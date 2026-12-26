import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { fakeGeolocation } from '../../tests/fixtures/geolocation'
import { maps, resetMaps } from '../../tests/fixtures/maplibre'
import { samplePhoto } from '../../tests/fixtures/photos'
import { fakePhotoUrls } from '../../tests/fixtures/photoUrls'
import { FLORENCE, GRANADA, ROME, sampleTrip, TOKYO } from '../../tests/fixtures/trips'
import { db } from '../data/database'
import { putPhotos } from '../data/photos'
import { parseCities } from '../domain/cities'
import type { Photo } from '../domain/photo'
import type { Mark, Trip } from '../domain/trip'
import { useAppUpdate } from '../platform/appUpdate'
import { loadCities } from '../platform/cityList'
import { saveFile } from '../platform/files'
import { reducePhoto } from '../platform/images'
import { createTravelImage } from '../platform/travelImage'
import { App } from './App'

/** Cover, rating and notes of a trip, countries to go to, provinces of Spain, globe and picture to share. */

vi.mock('maplibre-gl', () => import('../../tests/fixtures/maplibre'))
vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/cityList', () => ({ loadCities: vi.fn() }))
vi.mock('../platform/files', () => ({ saveFile: vi.fn() }))
vi.mock('../platform/travelImage', () => ({ createTravelImage: vi.fn() }))
vi.mock('../platform/images', async (original) => ({ ...await original<object>(), reducePhoto: vi.fn() }))

const NOT_SAVED = 'No se ha podido guardar el cambio. Inténtalo de nuevo.'

let urls: ReturnType<typeof fakePhotoUrls>
let changeDarkMode: (dark: boolean) => void

beforeEach(() => {
  resetMaps()
  fakeGeolocation()
  changeDarkMode = fakeDarkMode()
  urls = fakePhotoUrls()
  vi.mocked(useAppUpdate).mockReturnValue({ available: false, apply: vi.fn() })
  vi.mocked(loadCities).mockResolvedValue(parseCities('IT\tRoma\t\t41.89\t12.48'))
  vi.mocked(reducePhoto).mockReset()
  vi.mocked(saveFile).mockReset().mockResolvedValue(true)
  vi.mocked(createTravelImage).mockReset()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await db.delete()
  await db.open()
  urls.restore()
})

// Without pauses between keys. The files are chosen even if `accept` would hide them.
const userEvent = events.setup({ delay: null, applyAccept: false })

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const field = (label: string) => screen.getByLabelText(label)
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const rows = () => screen.queryAllByRole('listitem').map((row) => row.textContent)
const isPressed = (name: string | RegExp) => button(name).getAttribute('aria-pressed') === 'true'
const lastMap = async () => {
  await waitFor(() => { expect(maps.created.at(-1)?.paint.countries).toBeDefined() })
  return maps.created[maps.created.length - 1]
}
/** The rule of the colours of the last map, as text. */
const colours = async () => JSON.stringify((await lastMap()).paint.countries['fill-color'])
const openPart = (part: string) =>
  userEvent.click(within(screen.getByRole('group', { name: 'Qué se ve' })).getByRole('button', { name: part }))

/** Opens the tab of the trips with these ones and these marks saved, in one of its parts. */
async function openTrips(trips: Partial<Trip>[] = [], marks: [string, Mark['state']][] = [], part?: string) {
  await db.trips.bulkAdd(trips.map(sampleTrip))
  await db.marks.bulkAdd(marks.map(([id, state]) => ({ id, state, updatedAt: 1 })))
  render(<App />)
  await heading('Sitios')
  await press('Viajes')
  if (part) await openPart(part)
}

/** Leaves only one country in the list. Finding a button among all of them takes seconds without a browser. */
async function searchCountry(name: string) {
  await userEvent.clear(field('Buscar un país'))
  await userEvent.type(field('Buscar un país'), name)
}

/** Chooses a file in the form, which becomes this photo. */
async function choosePhoto(photo: Photo) {
  vi.mocked(reducePhoto).mockResolvedValueOnce(photo)
  await userEvent.upload(field('Archivo de la foto'), new File(['x'], 'foto.png', { type: 'image/png' }))
}

const waitForPhoto = (find: () => Element | null, bytes: Photo['image']) =>
  waitFor(async () => { expect(await urls.shows(find(), bytes)).toBe(true) })

const ITALY = { id: 'italy', cities: [ROME, FLORENCE], dates: { start: '2025-10-05', end: '2025-10-10' } }

test('adds a trip with its cover, its rating and its notes, and all is on its page', async () => {
  const photo = samplePhoto('cover')
  await openTrips()
  await press('Añadir viaje')
  await press('Añadir ciudad, país o lugar')
  await userEvent.type(field('Lugar o Plus Code'), 'roma')
  await userEvent.click(within((await screen.findAllByRole('listitem'))[0]).getByRole('button'))
  await press('Hecho')
  await press('No lo sé')
  expect(screen.queryByLabelText('Notas')).not.toBeInTheDocument()

  await press('Más detalles')
  expect(screen.getByRole('heading', { name: 'Foto de portada' })).toBeInTheDocument()
  await choosePhoto(photo)
  // A trip only has one.
  expect(await screen.findByRole('button', { name: 'Quitar foto' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Añadir foto' })).not.toBeInTheDocument()
  await press('4 de 5')
  await userEvent.type(field('Notas'), 'Volver en primavera.')
  await press('Guardar')

  await waitFor(() => { expect(rows()).toEqual(['Roma 🇮🇹Italia']) })
  await waitForPhoto(() => document.querySelector('.thumbnail img'), photo.thumbnail)
  await press(/^Roma/)
  expect(await heading('Roma')).toBeInTheDocument()
  expect(screen.getByText('Volver en primavera.')).toBeInTheDocument()
  expect(isPressed('4 de 5')).toBe(true)
  await waitForPhoto(() => document.querySelector('.photos img'), photo.image)

  await press('Ver foto a pantalla completa')
  expect(await heading('Foto')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
  await press('Cerrar')
  expect(button('Editar')).toBeInTheDocument()
})

test('a trip without extras does not show them, and its rating is changed on its page', async () => {
  await openTrips([ITALY], [], 'Viajes')
  await press(/^Roma y Florencia/)

  expect(screen.queryByRole('heading', { name: 'Notas' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Ver foto/ })).not.toBeInTheDocument()
  await press('5 de 5')
  await waitFor(() => { expect(isPressed('5 de 5')).toBe(true) })
  await press('5 de 5')
  await waitFor(() => { expect(isPressed('5 de 5')).toBe(false) })
  expect(await db.trips.get('italy')).not.toHaveProperty('rating')

  vi.spyOn(db.trips, 'update').mockRejectedValueOnce(new Error('Disk full'))
  await press('3 de 5')
  expect(await screen.findByRole('alert')).toHaveTextContent(NOT_SAVED)
})

test('the form of a trip opens with its extras, which can be removed', async () => {
  const photo = samplePhoto('cover')
  await putPhotos([photo])
  await openTrips([{ ...ITALY, photos: ['cover'], rating: 2, notes: 'Volver' }], [], 'Viajes')
  await press(/^Roma y Florencia/)
  await press('Editar')

  expect(button('Menos detalles')).toBeInTheDocument()
  expect(isPressed('2 de 5')).toBe(true)
  expect(field('Notas')).toHaveValue('Volver')
  await waitForPhoto(() => screen.getByAltText('Foto'), photo.image)
  await press('Quitar foto')
  await press('2 de 5')
  await userEvent.clear(field('Notas'))
  await press('Guardar')

  expect(await heading('Roma y Florencia')).toBeInTheDocument()
  const saved = await db.trips.get('italy')
  expect(saved).not.toHaveProperty('photos')
  expect(saved).not.toHaveProperty('rating')
  expect(saved).not.toHaveProperty('notes')
  expect(await db.photos.count()).toBe(0)
})

test.each<[string, Partial<Trip>]>([['photo', { photos: ['x'] }], ['rating', { rating: 1 }], ['notes', { notes: 'Volver' }]])(
  'the form opens the details of a trip that only has its %s', async (_what, extra) => {
    await openTrips([{ ...ITALY, ...extra }], [], 'Viajes')
    await press(/^Roma y Florencia/)
    await press('Editar')

    expect(button('Menos detalles')).toHaveAttribute('aria-expanded', 'true')
  },
)

test('the next trip starts without the extras of the one before', async () => {
  await openTrips()
  await press('Añadir viaje')
  const chooseCountry = async (text: string) => {
    await press('Añadir ciudad, país o lugar')
    await userEvent.type(field('Lugar o Plus Code'), text)
    await userEvent.click(within((await screen.findAllByRole('listitem'))[0]).getByRole('button'))
    await press('Hecho')
  }
  await chooseCountry('francia')
  await press('No lo sé')
  await press('Más detalles')
  await choosePhoto(samplePhoto('cover'))
  await press('4 de 5')
  await userEvent.type(field('Notas'), 'Volver')
  await waitFor(() => { expect(button('Guardar y añadir otro')).toBeEnabled() })
  await press('Guardar y añadir otro')
  expect(await screen.findByText('Guardado: Francia.')).toBeInTheDocument()

  await chooseCountry('portugal')
  await press('Más detalles')
  expect(button('Añadir foto')).toBeInTheDocument()
  expect(isPressed('4 de 5')).toBe(false)
  expect(field('Notas')).toHaveValue('')
  await press('Guardar')
  await waitFor(async () => { expect(await db.trips.count()).toBe(2) })
  const [portugal] = await db.trips.filter(({ countries }) => countries.includes('PT')).toArray()
  expect(Object.keys(portugal).sort()).toEqual(['cities', 'countries', 'createdAt', 'id', 'updatedAt'])
})

test('a trip cannot be saved while its photo is being prepared', async () => {
  await openTrips([ITALY], [], 'Viajes')
  await press(/^Roma y Florencia/)
  await press('Editar')
  await press('Más detalles')
  let finish: (photo: Photo) => void = () => undefined
  vi.mocked(reducePhoto).mockReturnValueOnce(new Promise((resolve) => { finish = resolve }))
  await userEvent.upload(field('Archivo de la foto'), new File(['x'], 'foto.png', { type: 'image/png' }))

  expect(button('Guardar')).toBeDisabled()
  act(() => { finish(samplePhoto()) })
  await waitFor(() => { expect(button('Guardar')).toBeEnabled() })
})

test('a country where the user wants to go is blue, until it is visited', async () => {
  await openTrips([ITALY], [], 'Países')
  await press('Quiero ir')
  expect(screen.getByText('Todavía no hay ninguno. Abre la ficha de un país y pulsa «Quiero ir».')).toBeInTheDocument()
  await press('Todos')
  await searchCountry('Perú')
  await press('Perú')
  expect(await colours()).toContain('["literal",[]]],"#5779ad"')

  await press('Quiero ir')
  expect(await screen.findByText('América del Sur · Quiero ir')).toBeInTheDocument()
  await waitFor(async () => { expect(await colours()).toContain('["literal",["PE"]]],"#5779ad"') })
  await press('Países')
  await press('Quiero ir')
  expect(rows()).toEqual(['PerúQuiero ir'])

  await openPart('Resumen')
  expect(screen.getByRole('img', { name: 'Mapa del mundo con 1 país en rojo y 1 en azul, donde quieres ir' })).toBeInTheDocument()
  expect(screen.getByText('Quiero ir')).toBeInTheDocument()
  expect(await colours()).toContain('["literal",["IT"]]],"#b3202c"')
  expect(await colours()).toContain('["literal",["PE"]]],"#5779ad"')

  await openPart('Países')
  await press('Todos')
  await searchCountry('Perú')
  await press('Perú, visitado')
  await waitFor(() => { expect(isPressed('Perú, visitado')).toBe(true) })
  expect(button('Perú')).toBeInTheDocument()
  await press('Perú')
  expect(screen.getByText('América del Sur · Visitado')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /quiero ir/i })).not.toBeInTheDocument()
})

test('the user can stop wanting to go to a country', async () => {
  await openTrips([], [['PE', 'wanted']], 'Países')
  await press(/^Perú ?Quiero ir$/)

  await press('Ya no quiero ir')
  expect(await screen.findByText('América del Sur · Sin visitar')).toBeInTheDocument()
  expect(await db.marks.count()).toBe(0)

  vi.spyOn(db.marks, 'put').mockRejectedValueOnce(new Error('Disk full'))
  await press('Quiero ir')
  expect(await screen.findByRole('alert')).toHaveTextContent(NOT_SAVED)
})

test('the trips and the hand mark the provinces of Spain', async () => {
  await openTrips([{ cities: [GRANADA] }], [['ES-M', 'visited'], ['PE', 'wanted']])
  await press(/^España por provincias ?2 de 50$/)

  expect(await heading('España')).toBeInTheDocument()
  expect(screen.getByText('2 de 50 provincias · 2 de 17 comunidades')).toBeInTheDocument()
  const drawing = screen.getByRole('img', { name: 'Mapa de España con 2 provincias en rojo' })
  expect(drawing.querySelectorAll('path')).toHaveLength(52)
  expect(drawing.querySelectorAll('.visited')).toHaveLength(2)
  expect(screen.getByRole('link', { name: 'ign.es' })).toHaveAttribute('href', 'https://www.ign.es/')
  // The trip would say otherwise.
  expect(button('Granada')).toBeDisabled()
  expect(isPressed('Granada')).toBe(true)

  await press('Málaga')
  expect(await screen.findByText('3 de 50 provincias · 2 de 17 comunidades')).toBeInTheDocument()
  await press('Ceuta')
  await waitFor(() => { expect(isPressed('Ceuta')).toBe(true) })
  expect(screen.getByText('3 de 50 provincias · 2 de 17 comunidades')).toBeInTheDocument()
  await press('Madrid')
  await press('Málaga')
  expect(await screen.findByText('1 de 50 provincias · 1 de 17 comunidades')).toBeInTheDocument()

  await press('Resumen')
  expect(button(/^España por provincias ?1 de 50$/)).toBeInTheDocument()
})

test('a province is also marked by touching it on the map, unless it is in a trip', async () => {
  await openTrips([{ cities: [GRANADA] }])
  await press(/^España por provincias ?1 de 50$/)
  // The order of the codes: ES-GR and ES-M.
  const shape = (code: string) => {
    const codes = 'A AB AL AV B BA BI BU C CA CC CE CO CR CS CU GC GI GR GU H HU J L LE LO LU M MA ML MU NA O OR P PM PO S SA SE SG SO SS T TE TF TO V VA VI Z ZA'
    return screen.getByRole('img').querySelectorAll('path')[codes.split(' ').indexOf(code)]
  }

  fireEvent.click(shape('GR'))
  fireEvent.click(shape('M'))
  await waitFor(() => { expect(isPressed('Madrid')).toBe(true) })
  expect(isPressed('Granada')).toBe(true)
  expect((await db.marks.toArray()).map(({ id }) => id)).toEqual(['ES-M'])

  vi.spyOn(db.marks, 'put').mockRejectedValueOnce(new Error('Disk full'))
  await press('Barcelona')
  expect(await screen.findByRole('alert')).toHaveTextContent(NOT_SAVED)
  expect(isPressed('Barcelona')).toBe(false)
})

test('Spain is visited while it has provinces marked', async () => {
  await openTrips([], [['ES-M', 'visited']], 'Países')

  expect(isPressed('España, visitado')).toBe(true)
  expect(button('España, visitado')).toBeDisabled()
  await press('España')
  expect(screen.getByText('Europa · Visitado')).toBeInTheDocument()
  expect(screen.getByText('Sale como visitado porque tiene provincias marcadas.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Quitar de visitados' })).not.toBeInTheDocument()
})

test('the large map becomes a globe, and is still one after opening a country', async () => {
  await openTrips([ITALY, { cities: [TOKYO], dates: { start: '2018', end: '2018' } }], [['PE', 'wanted']])
  await press('Ampliar')
  const shape = within(screen.getByRole('group', { name: 'Forma del mapa' }))
  let map = await lastMap()
  await waitFor(() => { expect(map.projection).toBe('mercator') })
  expect(map.paint.sea['background-color']).toBe('#ffffff')
  expect(await colours()).toContain('["literal",["PE"]]],"#5779ad"')

  await userEvent.click(shape.getByRole('button', { name: 'Globo' }))
  expect(isPressed('Globo')).toBe(true)
  expect(map.projection).toBe('globe')
  // Otherwise the sea could not be told from the background.
  expect([map.paint.sea['background-color'], map.paint.borders['line-color']]).toEqual(['#eceef2', '#eceef2'])
  // The same map, where the user left it.
  expect(maps.created.at(-1)).toBe(map)

  await press('Por años')
  // The countries to go to are not part of the history.
  expect(await colours()).toContain('["literal",[]]],"#5779ad"')
  act(() => { map.pressCountry('JP') })
  expect(await heading('Japón')).toBeInTheDocument()
  await press('Mapa')
  expect(isPressed('Globo')).toBe(true)
  expect(isPressed('Por años')).toBe(true)
  map = await lastMap()
  await waitFor(() => { expect(map.projection).toBe('globe') })

  act(() => { changeDarkMode(true) })
  map = await lastMap()
  await waitFor(() => { expect(map.projection).toBe('globe') })
  expect(map.paint.sea['background-color']).toBe('#17181b')
  await press('Plano')
  expect(map.projection).toBe('mercator')
  expect(map.paint.sea['background-color']).toBe('#000000')
})

test('the picture to share is shown before sharing it, with only the map and the figures', async () => {
  const file = new File(['dibujo'], 'mis-viajes.png', { type: 'image/png' })
  let finish: (file: File) => void = () => undefined
  vi.mocked(createTravelImage).mockReturnValue(new Promise((resolve) => { finish = resolve }))
  await openTrips([{ ...ITALY, name: 'Puente secreto', notes: 'Secreto' }, { cities: [TOKYO] }], [['PE', 'wanted'], ['ES-M', 'visited']])
  await press('Imagen para compartir')

  expect(await heading('Compartir')).toBeInTheDocument()
  expect(screen.getByText('Creando la imagen...')).toBeInTheDocument()
  expect(button('Compartir imagen')).toBeDisabled()
  act(() => { finish(file) })
  expect(await screen.findByRole('img', { name: 'Mapa del mundo con 3 países, 2 continentes, 3 ciudades, 2 % del mundo' })).toBeInTheDocument()
  expect(vi.mocked(createTravelImage).mock.calls).toEqual([
    [new Set(['IT', 'JP', 'ES']), { title: '3 países', figures: ['2 continentes', '3 ciudades'], aside: '2 % del mundo' }],
  ])
  expect(saveFile).not.toHaveBeenCalled()

  await press('Compartir imagen')
  expect(saveFile).toHaveBeenCalledExactlyOnceWith(file)
  vi.mocked(saveFile).mockRejectedValueOnce(new Error('Refused'))
  await press('Compartir imagen')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido compartir la imagen. Inténtalo de nuevo.')

  const address = screen.getByRole('img').getAttribute('src')
  await press('Cerrar')
  expect(await heading('Viajes')).toBeInTheDocument()
  expect(urls.released).toContain(address)
})

test('explains that the picture could not be created', async () => {
  vi.mocked(createTravelImage).mockRejectedValue(new Error('The browser cannot draw'))
  await openTrips([ITALY])
  await press('Imagen para compartir')

  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido crear la imagen. Cierra esta pantalla y vuelve a abrirla.')
  expect(button('Compartir imagen')).toBeDisabled()
})

test('a picture that is ready after closing is not kept', async () => {
  let finish: (file: File) => void = () => undefined
  vi.mocked(createTravelImage).mockReturnValue(new Promise((resolve) => { finish = resolve }))
  await openTrips([ITALY])
  await press('Imagen para compartir')
  await press('Cerrar')
  const create = vi.spyOn(URL, 'createObjectURL')
  await act(async () => { finish(new File(['x'], 'mis-viajes.png')); await Promise.resolve() })

  expect(create).not.toHaveBeenCalled()
})
