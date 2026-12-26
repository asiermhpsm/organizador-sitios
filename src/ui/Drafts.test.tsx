import { render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeGeolocation } from '../../tests/fixtures/geolocation'
import { sampleIdea } from '../../tests/fixtures/ideas'
import { samplePhoto } from '../../tests/fixtures/photos'
import { fakePhotoUrls } from '../../tests/fixtures/photoUrls'
import { samplePlace } from '../../tests/fixtures/places'
import { ROME, sampleTrip } from '../../tests/fixtures/trips'
import { db } from '../data/database'
import { draftsDb } from '../data/drafts'
import { deletePlace } from '../data/places'
import { useAppUpdate } from '../platform/appUpdate'
import { reducePhoto } from '../platform/images'
import { App } from './App'

vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/images', async (original) => ({ ...await original<object>(), reducePhoto: vi.fn() }))

let urls: ReturnType<typeof fakePhotoUrls>

beforeEach(() => {
  fakeGeolocation()
  urls = fakePhotoUrls()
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
const press = (name: string | RegExp) => userEvent.click(button(name))
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
const notice = () => screen.queryByRole('region', { name: 'Te quedó a medias' })
const findNotice = () => screen.findByRole('region', { name: 'Te quedó a medias' })
/** Waits until as many forms as these are kept. */
const expectDrafts = (count: number) => waitFor(async () => { expect(await draftsDb.drafts.count()).toBe(count) })

/** Presses a button of the notice. */
async function pressInNotice(name: string) {
  await userEvent.click(within(await findNotice()).getByRole('button', { name }))
}

/** Closes the app without any warning, as the phone does, and opens it again. */
async function reopen(app: { unmount: () => void }) {
  app.unmount()
  const next = render(<App />)
  await heading('Sitios')
  return next
}

test('continues a new place with everything that was written, and saves it only once', async () => {
  const photo = samplePhoto()
  vi.mocked(reducePhoto).mockResolvedValueOnce(photo)
  const app = render(<App />)
  await heading('Sitios')
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await userEvent.type(field('Nombre'), 'Bar')
  await press('Bar')
  await press('Más detalles')
  await userEvent.upload(field('Archivo de la foto'), new File(['x'], 'foto.png', { type: 'image/png' }))
  await screen.findByAltText('Foto')
  await press('€€')
  await userEvent.type(field('Etiquetas'), 'terraza')
  await waitFor(async () => { expect(JSON.stringify(await draftsDb.drafts.toArray())).toContain('terraza') })
  await reopen(app)

  expect(await findNotice()).toHaveTextContent('Bar')
  await pressInNotice('Seguir')
  await heading('Añadir sitio')
  expect(field('Nombre')).toHaveValue('Bar')
  expect(field('Etiquetas')).toHaveValue('terraza')
  expect(button('€€')).toHaveAttribute('aria-pressed', 'true')
  await waitFor(async () => { expect(await urls.shows(screen.getByAltText('Foto'), photo.image)).toBe(true) })
  await press('Guardar')

  await heading('Bar')
  expect(await db.places.toArray()).toMatchObject([
    { name: 'Bar', categoryId: 'bar', price: 2, tags: ['terraza'], photos: [photo.id] },
  ])
  expect(await db.photos.count()).toBe(1)
  await press('Sitios')
  expect(notice()).not.toBeInTheDocument()
  await expectDrafts(0)
  expect(await draftsDb.photos.count()).toBe(0)
})

test('a deleted category is not used by what was left written', async () => {
  const app = render(<App />)
  await heading('Sitios')
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await userEvent.type(field('Nombre'), 'Tasca')
  await press('Bar')
  await waitFor(async () => { expect(JSON.stringify(await draftsDb.drafts.toArray())).toContain('"bar"') })
  await db.categories.delete('bar')
  await reopen(app)

  await pressInNotice('Seguir')
  await heading('Añadir sitio')
  await press('Guardar')

  await heading('Tasca')
  expect(await db.places.toArray()).toMatchObject([{ categoryId: 'other' }])
})

test('continues an idea and a trip that were being edited', async () => {
  await db.ideas.add(sampleIdea({ id: 'dice', name: 'Dado' }))
  await db.trips.add(sampleTrip({ id: 'rome', cities: [ROME] }))
  let app = render(<App />)
  await heading('Sitios')
  await press('Ideas')
  await press(/^Dado/)
  await press('Editar')
  await userEvent.type(field('Para quién'), 'Marta')
  await userEvent.type(field('Ocasión'), 'Navidad')
  await waitFor(async () => { expect(JSON.stringify(await draftsDb.drafts.toArray())).toContain('Navidad') })
  app = await reopen(app)

  await pressInNotice('Seguir')
  await heading('Editar idea')
  await press('Guardar')
  await heading('Dado')
  expect(await db.ideas.toArray()).toMatchObject([{ id: 'dice', recipients: ['Marta'], occasions: ['Navidad'] }])
  await expectDrafts(0)

  // It goes back where it was continued.
  await press('Sitios')
  await press('Viajes')
  await userEvent.click(within(screen.getByRole('group', { name: 'Qué se ve' })).getByRole('button', { name: 'Viajes' }))
  await press(/^Roma/)
  await press('Editar')
  await userEvent.type(field('Nombre del viaje'), 'Vacaciones')
  await waitFor(async () => { expect(JSON.stringify(await draftsDb.drafts.toArray())).toContain('Vacaciones') })
  await reopen(app)

  await pressInNotice('Seguir')
  await heading('Editar viaje')
  await press('Guardar')
  await heading('Vacaciones')
  expect(await db.trips.toArray()).toMatchObject([{ id: 'rome', name: 'Vacaciones' }])
  await expectDrafts(0)
})

test('adding several trips in a row leaves nothing behind', async () => {
  render(<App />)
  await heading('Sitios')
  await press('Viajes')
  await press('Añadir viaje')
  await press('Mes')
  await userEvent.type(field('Nombre del viaje'), 'Fiordos')
  await press('Añadir ciudad, país o lugar')
  await userEvent.type(field('Lugar o Plus Code'), 'noruega')
  await userEvent.click(within(screen.getAllByRole('listitem')[0]).getByRole('button'))
  await press('Hecho')
  await press('No lo sé')
  await press('Guardar y añadir otro')
  await screen.findByText('Guardado: Fiordos.')
  await expectDrafts(0)

  await userEvent.type(field('Nombre del viaje'), 'Lagos')
  await expectDrafts(1)
  await press('Cerrar')

  expect(await db.trips.count()).toBe(1)
  await expectDrafts(0)
})

test.each([
  ['Añadir sitio', 'Sitios', 'Sitio sin nombre'], ['Añadir idea', 'Ideas', 'Idea sin nombre'],
])('«%s» leaves nothing if it is cancelled, or if what was written is erased', async (add, tab, title) => {
  const isPlace = tab === 'Sitios'
  const open = async () => {
    await press(add)
    if (isPlace) await press(/^Escribirlo a mano/)
    await press('Más detalles')
  }
  const app = render(<App />)
  await heading('Sitios')
  await press(tab)
  await open()
  await userEvent.type(field('Notas'), 'x')
  await expectDrafts(1)
  await userEvent.clear(field('Notas'))
  await expectDrafts(0)
  await userEvent.type(field('Notas'), 'x')
  await expectDrafts(1)
  if (isPlace) await press('Atrás')
  await press('Cancelar')
  await expectDrafts(0)
  await heading(tab)
  expect(notice()).not.toBeInTheDocument()

  await open()
  await userEvent.type(field('Notas'), 'x')
  await expectDrafts(1)
  await reopen(app)
  expect(await findNotice()).toHaveTextContent(title)
})

test('deleting what was being edited forgets what was written', async () => {
  await db.places.add(samplePlace({ id: 'bar', name: 'Taberna' }))
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: /^Taberna/ }))
  await press('Editar')
  await userEvent.type(field('Notas'), 'x')
  await expectDrafts(1)
  await press('Borrar sitio')

  await screen.findByText(/Todavía no hay sitios/)
  await expectDrafts(0)
})

test('what was left of a place that no longer exists is not offered', async () => {
  await db.places.bulkAdd([samplePlace({ id: 'bar', name: 'Taberna' }), samplePlace({ id: 'other', name: 'Otro' })])
  const app = render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: /^Taberna/ }))
  await press('Editar')
  await userEvent.type(field('Notas'), 'x')
  await expectDrafts(1)
  await reopen(app)
  await findNotice()
  // In the page of another place it is not offered either.
  await press(/^Otro/)
  await heading('Otro')
  expect(notice()).not.toBeInTheDocument()
  await press('Sitios')
  await findNotice()

  await deletePlace('bar')

  await waitFor(() => { expect(notice()).not.toBeInTheDocument() })
})

test('giving up asks first, and shows what was left before', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  let app = render(<App />)
  for (const name of ['Primero', 'Segundo']) {
    await heading('Sitios')
    await press('Añadir sitio')
    await press(/^Escribirlo a mano/)
    await userEvent.type(field('Nombre'), name)
    await waitFor(async () => { expect(JSON.stringify(await draftsDb.drafts.toArray())).toContain(name) })
    app = await reopen(app)
  }

  await pressInNotice('Descartar')
  expect(confirm).toHaveBeenCalledExactlyOnceWith('¿Descartar «Segundo»? Se perderá lo que escribiste.')
  expect(notice()).toHaveTextContent('Segundo')

  confirm.mockReturnValue(true)
  await pressInNotice('Descartar')
  await waitFor(() => { expect(notice()).toHaveTextContent('Primero') })
  await pressInNotice('Descartar')
  await waitFor(() => { expect(notice()).not.toBeInTheDocument() })
})

test('says so if a draft cannot be opened, and keeps it', async () => {
  const app = render(<App />)
  await heading('Sitios')
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await userEvent.type(field('Nombre'), 'Bar')
  await expectDrafts(1)
  await reopen(app)
  await findNotice()
  vi.spyOn(draftsDb.photos, 'get').mockRejectedValueOnce(new Error('broken'))

  await pressInNotice('Seguir')

  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido abrir. Inténtalo de nuevo.')
  await pressInNotice('Seguir')
  await heading('Añadir sitio')
})

test('without room to keep what is written, the app works as before', async () => {
  vi.spyOn(draftsDb.drafts, 'put').mockRejectedValue(new Error('full'))
  vi.spyOn(draftsDb.drafts, 'toArray').mockRejectedValue(new Error('broken'))
  vi.spyOn(draftsDb, 'transaction').mockRejectedValue(new Error('broken'))
  render(<App />)
  await heading('Sitios')
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await userEvent.type(field('Nombre'), 'Bar')
  await press('Guardar')

  await heading('Bar')
  expect(await db.places.count()).toBe(1)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
