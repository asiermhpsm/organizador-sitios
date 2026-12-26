import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeGeolocation } from '../../tests/fixtures/geolocation'
import { sampleIdea } from '../../tests/fixtures/ideas'
import { samplePhoto } from '../../tests/fixtures/photos'
import { fakePhotoUrls } from '../../tests/fixtures/photoUrls'
import { samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import { putPhotos } from '../data/photos'
import type { Photo } from '../domain/photo'
import { useAppUpdate } from '../platform/appUpdate'
import { reducePhoto } from '../platform/images'
import { App } from './App'

vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/images', async (original) => ({ ...await original<object>(), reducePhoto: vi.fn() }))

let urls: ReturnType<typeof fakePhotoUrls>

beforeEach(() => {
  fakeGeolocation()
  urls = fakePhotoUrls()
  vi.mocked(reducePhoto).mockReset()
  vi.mocked(useAppUpdate).mockReturnValue({ available: false, apply: vi.fn() })
})

afterEach(async () => {
  await db.delete()
  await db.open()
  urls.restore()
})

// Without pauses between keys. The files are chosen even if `accept` would hide them.
const userEvent = events.setup({ delay: null, applyAccept: false })

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const noButton = (name: string | RegExp) => screen.queryByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
const thumbnails = () => screen.getAllByRole('listitem').map((row) => row.querySelector('.thumbnail'))
const images = () => [...document.querySelectorAll('main img')]

/** Waits until an image shows this photo, or its thumbnail. */
const waitForPhoto = (image: () => Element | null, bytes: Photo['image']) =>
  waitFor(async () => { expect(await urls.shows(image(), bytes)).toBe(true) })

/** Chooses a file in the form, which becomes this photo. */
async function choosePhoto(photo: Photo) {
  vi.mocked(reducePhoto).mockResolvedValueOnce(photo)
  await userEvent.upload(field('Archivo de la foto'), new File(['x'], 'foto.png', { type: 'image/png' }))
}

/** Ids of all the photos and thumbnails saved. */
const savedIds = async () => ({
  photos: await db.photos.toCollection().primaryKeys(),
  thumbnails: await db.thumbnails.toCollection().primaryKeys(),
})

/** Opens the app with a place that has these photos. */
async function openPlaceWith(...photos: Photo[]) {
  await putPhotos(photos)
  const ids = photos.map(({ id }) => id)
  await db.places.add(samplePlace({ id: 'cafe', name: 'Café Alfil', ...(ids.length > 0 ? { photos: ids } : {}) }))
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: /Café Alfil/ }))
  await heading('Café Alfil')
}

test('adds two photos to a new place, and then no more', async () => {
  const [first, second] = [samplePhoto(), samplePhoto()]
  render(<App />)
  await heading('Sitios')
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await press('Más detalles')
  expect(field('Archivo de la foto').accept).toBe('image/*')
  await userEvent.type(field('Nombre'), 'Café Alfil')

  await choosePhoto(first)
  await waitForPhoto(() => screen.getByAltText('Foto'), first.image)
  expect(screen.queryByText('Principal')).not.toBeInTheDocument()
  expect(noButton(/Hacer principal/)).not.toBeInTheDocument()

  await choosePhoto(second)
  await waitForPhoto(() => screen.getByAltText('Foto 2'), second.image)
  expect(screen.getByText('Principal')).toBeInTheDocument()
  expect(noButton('Añadir foto')).not.toBeInTheDocument()
  expect(await db.photos.count()).toBe(0)
  await press('Guardar')

  await heading('Café Alfil')
  expect((await db.places.toArray())[0].photos).toEqual([first.id, second.id])
  expect([...(await db.photos.get(first.id))?.bytes ?? []]).toEqual([...first.image])
  await waitForPhoto(() => images()[0], first.image)
  await waitForPhoto(() => images()[1], second.image)
  await press('Sitios')
  await waitForPhoto(() => thumbnails()[0]?.querySelector('img') ?? null, first.thumbnail)
})

test('the button opens the file picker', async () => {
  render(<App />)
  await heading('Sitios')
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await press('Más detalles')
  const opened = vi.fn()
  field('Archivo de la foto').addEventListener('click', opened)

  await press('Añadir foto')

  expect(opened).toHaveBeenCalledOnce()
})

test('while a photo is being prepared nothing can be saved or added', async () => {
  let finish: (photo: Photo) => void = () => undefined
  vi.mocked(reducePhoto).mockReturnValueOnce(new Promise((resolve) => { finish = resolve }))
  render(<App />)
  await heading('Sitios')
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await press('Más detalles')
  await userEvent.type(field('Nombre'), 'Café')
  expect(button('Guardar')).toBeEnabled()

  await userEvent.upload(field('Archivo de la foto'), new File(['x'], 'foto.png'))
  expect(button('Preparando la foto...')).toBeDisabled()
  expect(button('Guardar')).toBeDisabled()

  await act(async () => {
    finish(samplePhoto())
    await Promise.resolve()
  })
  expect(button('Añadir foto')).toBeEnabled()
  expect(button('Guardar')).toBeEnabled()
})

test('explains that a file cannot be read, keeps the form and accepts another one', async () => {
  render(<App />)
  await heading('Sitios')
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await press('Más detalles')
  await userEvent.type(field('Nombre'), 'Café')
  vi.mocked(reducePhoto).mockRejectedValueOnce(new Error('Not an image'))

  await userEvent.upload(field('Archivo de la foto'), new File(['x'], 'nota.txt'))

  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido leer esta foto. Prueba con otra.')
  expect(field('Nombre')).toHaveValue('Café')
  expect(button('Guardar')).toBeEnabled()
  await choosePhoto(samplePhoto())
  expect(await screen.findByAltText('Foto')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('changes the main photo', async () => {
  const [first, second] = [samplePhoto(), samplePhoto()]
  await openPlaceWith(first, second)
  await press('Editar')

  await press('Hacer principal la foto 2')
  await waitForPhoto(() => screen.getByAltText('Foto 1'), second.image)
  await press('Guardar')

  await heading('Café Alfil')
  expect((await db.places.get('cafe'))?.photos).toEqual([second.id, first.id])
  await press('Sitios')
  await waitForPhoto(() => thumbnails()[0]?.querySelector('img') ?? null, second.thumbnail)
})

test('removing a photo deletes nothing until it is saved', async () => {
  const [first, second] = [samplePhoto(), samplePhoto()]
  await openPlaceWith(first, second)

  await press('Editar')
  await press('Quitar foto 1')
  expect(screen.getByAltText('Foto')).toBeInTheDocument()
  expect(button('Añadir foto')).toBeInTheDocument()
  await press('Cancelar')
  expect((await db.places.get('cafe'))?.photos).toEqual([first.id, second.id])
  expect(images()).toHaveLength(2)

  await press('Editar')
  await press('Quitar foto 1')
  await press('Guardar')
  await heading('Café Alfil')
  expect((await db.places.get('cafe'))?.photos).toEqual([second.id])
  expect(await savedIds()).toEqual({ photos: [second.id], thumbnails: [second.id] })

  await press('Editar')
  await press('Quitar foto')
  await press('Guardar')
  await heading('Café Alfil')
  expect(await db.places.get('cafe')).not.toHaveProperty('photos')
  expect(images()).toEqual([])
  await press('Sitios')
  expect(thumbnails()).toEqual([null])
})

test('the photos survive the search by name', async () => {
  render(<App />)
  await heading('Sitios')
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await press('Más detalles')
  await choosePhoto(samplePhoto())
  await screen.findByAltText('Foto')

  await press('Añadir ubicación')
  await heading('Ubicación')
  await press('Atrás')

  expect(screen.getByAltText('Foto')).toBeInTheDocument()
})

test('deleting the place deletes its photos', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  await openPlaceWith(samplePhoto())
  await press('Editar')

  await press('Borrar sitio')

  await heading('Sitios')
  expect(await savedIds()).toEqual({ photos: [], thumbnails: [] })
})

test('an idea has photos too: in its form, its details and both lists', async () => {
  const photo = samplePhoto()
  await db.ideas.add(sampleIdea({ id: 'book', name: 'Libro', location: { lat: 40.41, lng: -3.7 } }))
  render(<App />)
  await heading('Sitios')
  await press('Ideas')
  expect(thumbnails()).toEqual([null])
  await press('Libro')
  await press('Editar')

  await choosePhoto(photo)
  await screen.findByAltText('Foto')
  await press('Guardar')

  await heading('Libro')
  expect((await db.ideas.get('book'))?.photos).toEqual([photo.id])
  await press('Ver foto a pantalla completa')
  await waitForPhoto(() => screen.getByAltText('Foto 1 de Libro'), photo.image)
  await press('Cerrar')
  await heading('Libro')
  await press('Ideas')
  await waitForPhoto(() => thumbnails()[0]?.querySelector('img') ?? null, photo.thumbnail)
  await press('Sitios')
  await waitForPhoto(() => thumbnails()[0]?.querySelector('img') ?? null, photo.thumbnail)
})

test('opens the pressed photo in full screen, says which one it is and returns', async () => {
  // jsdom does not measure: each photo is as wide as the screen of the phone.
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(390)
  await openPlaceWith(samplePhoto(), samplePhoto())

  await press('Ver foto 2 a pantalla completa')
  await heading('2 de 2')
  const strip = screen.getByRole('group', { name: 'Fotos de Café Alfil' })
  expect(strip.scrollLeft).toBe(390)
  expect(within(strip).getAllByRole('img').map((image) => image.getAttribute('alt'))).toEqual([
    'Foto 1 de Café Alfil', 'Foto 2 de Café Alfil',
  ])

  strip.scrollLeft = 100
  fireEvent.scroll(strip)
  await heading('1 de 2')
  await press('Cerrar')
  expect(await heading('Café Alfil')).toBeInTheDocument()
})

test('with only one photo there is nothing to count', async () => {
  await openPlaceWith(samplePhoto())

  await press('Ver foto a pantalla completa')

  expect(await heading('Foto')).toBeInTheDocument()
})

test('releases the large photos when they are no longer seen', async () => {
  const photo = samplePhoto()
  await openPlaceWith(photo)
  await waitForPhoto(() => images()[0], photo.image)
  const url = images()[0].getAttribute('src')

  await press('Sitios')

  expect(urls.released).toContain(url)
})

test('a photo that cannot be read does not prevent from seeing the rest', async () => {
  vi.spyOn(db.photos, 'get').mockRejectedValue(new Error('Unreadable'))
  vi.spyOn(db.thumbnails, 'toArray').mockRejectedValue(new Error('Unreadable'))
  await openPlaceWith(samplePhoto())

  expect(button('Ver foto a pantalla completa')).toBeInTheDocument()
  expect(images()[0]).not.toHaveAttribute('src')
  await press('Sitios')
  expect(thumbnails()[0]).toBeEmptyDOMElement()
})

/** Touches the first photo in full screen with these fingers, given by their position. */
function touch(type: 'touchStart' | 'touchMove' | 'touchEnd', ...fingers: [number, number][]) {
  const area = screen.getAllByRole('img')[0]
  // Returns false if the app takes charge of the gesture instead of the browser.
  return fireEvent[type](area, { touches: fingers.map(([clientX, clientY]) => ({ clientX, clientY })), cancelable: true })
}

/** Opens a photo of 400 x 300 in a full screen of 400 x 600. */
async function openViewer() {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 400, 600))
  await openPlaceWith(samplePhoto())
  await press('Ver foto a pantalla completa')
  await heading('Foto')
  return () => screen.getByRole('img').parentElement?.style.transform
}

const loadImage = () => {
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(1600)
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(1200)
}

test('two fingers enlarge the photo, and then one moves it', async () => {
  const transform = await openViewer()
  loadImage()
  expect(transform()).toBe('translate(0px, 0px) scale(1)')

  // Around the centre of the area, which is at 200, 400.
  expect(touch('touchStart', [150, 400], [250, 400])).toBe(false)
  expect(touch('touchMove', [100, 400], [300, 400])).toBe(false)
  expect(transform()).toBe('translate(0px, 0px) scale(2)')

  // Raising a finger does not move the photo.
  touch('touchEnd', [100, 400])
  expect(transform()).toBe('translate(0px, 0px) scale(2)')
  expect(touch('touchMove', [130, 400])).toBe(false)
  expect(transform()).toBe('translate(30px, 0px) scale(2)')

  touch('touchEnd')
  touch('touchStart', [100, 400], [300, 400])
  touch('touchMove', [150, 400], [250, 400])
  expect(transform()).toBe('translate(0px, 0px) scale(1)')
})

test('one finger over the whole photo is left to the browser, to pass to the next one', async () => {
  const transform = await openViewer()
  loadImage()

  expect(touch('touchStart', [150, 400])).toBe(true)
  expect(touch('touchMove', [50, 400])).toBe(true)

  expect(transform()).toBe('translate(0px, 0px) scale(1)')
})

test('a photo that is not loaded yet is not enlarged', async () => {
  const transform = await openViewer()

  touch('touchStart', [150, 400], [250, 400])
  touch('touchMove', [100, 400], [300, 400])

  expect(transform()).toBe('translate(0px, 0px) scale(1)')
})
