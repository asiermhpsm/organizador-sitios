import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { fakeGeolocation } from '../../tests/fixtures/geolocation'
import { maps, resetMaps } from '../../tests/fixtures/maplibre'
import { samplePlace } from '../../tests/fixtures/places'
import { FLORENCE, ROME, sampleTrip, TOKYO } from '../../tests/fixtures/trips'
import { db } from '../data/database'
import { parseCities } from '../domain/cities'
import type { Trip } from '../domain/trip'
import { useAppUpdate } from '../platform/appUpdate'
import { loadCities } from '../platform/cityList'
import { findPlaces, type SearchResult } from '../platform/geocoder'
import { App } from './App'

vi.mock('maplibre-gl', () => import('../../tests/fixtures/maplibre'))
vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/geocoder', () => ({ findPlaces: vi.fn() }))
vi.mock('../platform/cityList', () => ({ loadCities: vi.fn() }))

const CITIES = parseCities([
  'IT\tRoma\t\t41.89\t12.48', 'IT\tFlorencia\tFirenze\t43.78\t11.25', 'JP\tTokio\t\t35.69\t139.69', 'ES\tGranada\t\t37.19\t-3.61\tGR',
].join('\n'))

let changeDarkMode: (dark: boolean) => void

beforeEach(() => {
  // Only the date: the rest of the clock works as always.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T12:00:00') })
  resetMaps()
  fakeGeolocation()
  changeDarkMode = fakeDarkMode()
  vi.mocked(useAppUpdate).mockReturnValue({ available: true, apply: vi.fn() })
  vi.mocked(loadCities).mockReset().mockResolvedValue(CITIES)
  vi.mocked(findPlaces).mockReset()
})

afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  await db.delete()
  await db.open()
})

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const field = (label: string) => screen.getByLabelText(label)
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const rows = () => screen.queryAllByRole('listitem').map((row) => row.textContent)
const titles = () => screen.queryAllByRole('heading', { level: 2 }).map((title) => title.textContent)
const definitions = () => screen.queryAllByRole('term')
  .map((term, i) => [term.textContent, screen.getAllByRole('definition')[i].textContent])
const write = (label: string, value: string) => { fireEvent.change(field(label), { target: { value } }) }
const lastMap = async () => {
  await waitFor(() => { expect(maps.created.at(-1)?.paint.countries).toBeDefined() })
  return maps.created[maps.created.length - 1]
}

/** Opens the tab of the trips with these ones saved, in one of its parts. */
async function openTrips(trips: Partial<Trip>[] = [], marks: string[] = [], part?: string) {
  await db.trips.bulkAdd(trips.map(sampleTrip))
  await db.marks.bulkAdd(marks.map((id) => ({ id, state: 'visited' as const, updatedAt: 1 })))
  render(<App />)
  await heading('Sitios')
  await press('Viajes')
  if (part) await userEvent.click(within(screen.getByRole('group', { name: 'Qué se ve' })).getByRole('button', { name: part }))
}

/** Writes in the search of cities and countries and presses the first result. */
async function choose(...texts: string[]) {
  await press('Añadir ciudad, país o lugar')
  for (const text of texts) {
    await userEvent.type(field('Lugar o Plus Code'), text)
    await userEvent.click(within((await screen.findAllByRole('listitem'))[0]).getByRole('button'))
  }
  await press('Hecho')
}

const ITALY = { cities: [ROME, FLORENCE], dates: { start: '2025-10-05', end: '2025-10-10' } }
const JAPAN = { cities: [TOKYO], name: 'Luna de miel', dates: { start: '2018', end: '2018' } }
const UNDATED = { countries: ['FR'] }

test('explains how to start when there are no trips', async () => {
  await openTrips()

  expect(await heading('Viajes')).toBeInTheDocument()
  const text = 'Todavía no hay viajes. Pulsa el botón + para añadir el primero, o marca en «Países» los que ya conoces.'
  expect(screen.getByText(text)).toBeInTheDocument()
  expect(button('Resumen')).toHaveAttribute('aria-pressed', 'true')
  const tabs = within(screen.getByRole('navigation')).getAllByRole('button')
  expect(tabs.map((tab) => tab.textContent)).toEqual(['Sitios', 'Viajes', 'Ideas', 'Ajustes', ''])
  expect(tabs.map((tab) => tab.getAttribute('aria-current'))).toEqual([null, 'page', null, null, null])
  expect(maps.created).toEqual([])
})

test('adds a trip with several cities and its days', async () => {
  await openTrips()
  await press('Añadir viaje')

  expect(await heading('Nuevo viaje')).toBeInTheDocument()
  expect(button('Guardar')).toBeDisabled()
  expect(button('Guardar y añadir otro')).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Borrar viaje' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Actualizar' })).not.toBeInTheDocument()

  await choose('firenze', 'roma', 'japon')
  await press('Quitar Florencia, Italia')
  write('Ida', '2025-10-05')
  expect(field('Vuelta')).toHaveValue('2025-10-05')
  write('Vuelta', '2025-10-10')
  await press('Guardar')

  expect(await heading('Viajes')).toBeInTheDocument()
  await waitFor(() => { expect(rows()).toEqual(['Roma 🇮🇹🇯🇵Italia y Japón · 5 al 10 oct · 6 días']) })
  expect(await db.trips.toArray()).toMatchObject([
    { countries: ['IT', 'JP'], cities: [ROME], dates: { start: '2025-10-05', end: '2025-10-10' } },
  ])
})

test('adds several trips in a row, with the same kind of date', async () => {
  await openTrips()
  await press('Añadir viaje')
  await choose('roma')
  await press('Año')
  await userEvent.type(field('Año del viaje'), '2019')
  await userEvent.type(field('Nombre del viaje'), 'Escapada')
  await press('Guardar y añadir otro')

  expect(await screen.findByText('Guardado: Escapada.')).toBeInTheDocument()
  expect(button('Año')).toHaveAttribute('aria-pressed', 'true')
  expect(field('Año del viaje')).toHaveValue('')
  expect(field('Nombre del viaje')).toHaveValue('')
  expect(button('Guardar y añadir otro')).toBeDisabled()

  await choose('francia')
  await press('No lo sé')
  await press('Guardar y añadir otro')
  expect(await screen.findByText('Guardado: Francia.')).toBeInTheDocument()

  await press('Cerrar')
  expect(await heading('Viajes')).toBeInTheDocument()
  expect((await db.trips.toArray()).sort((a, b) => a.countries[0].localeCompare(b.countries[0]))).toMatchObject([
    { countries: ['FR'], cities: [] }, { countries: ['IT'], name: 'Escapada', dates: { start: '2019', end: '2019' } },
  ])
})

test('explains what is wrong and takes the user to it', async () => {
  await openTrips()
  await press('Añadir viaje')
  await choose('roma')

  await press('Guardar')
  expect(field('Ida')).toHaveAccessibleDescription('Elige el día de ida.')
  expect(field('Ida')).toHaveFocus()

  write('Ida', '2025-10-05')
  write('Vuelta', '2025-10-01')
  await press('Guardar')
  expect(field('Vuelta')).toHaveAccessibleDescription('La vuelta no puede ser anterior a la ida.')

  await press('Mes')
  expect(screen.queryByText('La vuelta no puede ser anterior a la ida.')).not.toBeInTheDocument()
  write('Mes del viaje', '2025-10')
  // The chosen one cannot be left without choosing.
  await press('Mes')
  await press('Guardar')

  await waitFor(() => { expect(rows()).toEqual(['Roma 🇮🇹Italia · octubre']) })
})

test('a city is added once, and the search is empty for the next one', async () => {
  await openTrips()
  await press('Añadir viaje')
  await press('Añadir ciudad, país o lugar')

  await userEvent.type(field('Lugar o Plus Code'), 'rom')
  expect(await screen.findByText('Ciudad · Italia')).toBeInTheDocument()
  await press(/^Roma/)
  expect(field('Lugar o Plus Code')).toHaveValue('')
  await userEvent.type(field('Lugar o Plus Code'), 'roma')
  await press(/^Roma/)

  expect(screen.getAllByRole('button', { name: 'Quitar Roma, Italia' })).toHaveLength(1)
  await press('Quitar Roma, Italia')
  expect(screen.queryByRole('button', { name: 'Quitar Roma, Italia' })).not.toBeInTheDocument()
})

test('while the list of cities opens, or if it cannot, the countries can be added', async () => {
  let fail: (error: Error) => void = vi.fn()
  vi.mocked(loadCities).mockReturnValue(new Promise((_resolve, reject) => { fail = reject }))
  await openTrips()
  await press('Añadir viaje')
  await press('Añadir ciudad, país o lugar')
  expect(screen.getByText('Abriendo la lista de ciudades...')).toBeInTheDocument()

  await act(async () => {
    fail(new Error('Load failed'))
    await Promise.resolve()
  })
  expect(screen.getByText(
    'No se ha podido abrir la lista de ciudades. Puedes añadir países. Para lo demás, pulsa Buscar y se mirará en internet.',
  )).toBeInTheDocument()

  await userEvent.type(field('Lugar o Plus Code'), 'portugal')
  await press(/^Portugal/)
  await press('Quitar Portugal')
  expect(screen.queryByRole('button', { name: 'Quitar Portugal' })).not.toBeInTheDocument()
})

const TOWN = { name: 'Aldea Inventada', address: 'Italia', location: { lat: 42, lng: 13 }, country: 'IT', isTown: true as const }

/** Opens the search on the Internet, with this answer. */
async function searchTown(answer: SearchResult) {
  vi.mocked(findPlaces).mockResolvedValue(answer)
  await openTrips()
  await press('Añadir viaje')
  await press('Añadir ciudad, país o lugar')
  await userEvent.type(field('Lugar o Plus Code'), ' Aldea ')
  expect(await screen.findByText('No está en la lista de la app, pulsa Buscar y se mirará en internet.')).toBeInTheDocument()
  expect(findPlaces).not.toHaveBeenCalled()
  await press('Buscar')
}

test('a town that is not in the list is looked for on the Internet, without saying where the user is', async () => {
  await searchTown({ places: [{ ...TOWN, name: 'Sin país', country: undefined }, { ...TOWN, country: 'XX' }, TOWN] })

  expect(vi.mocked(findPlaces).mock.calls).toEqual([['Aldea', undefined, false]])
  await waitFor(() => { expect(rows()).toEqual(['Aldea InventadaCiudad o pueblo · Italia']) })
  expect(screen.getByRole('heading', { name: 'Otros lugares, por internet' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'OpenStreetMap' })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright')
  await press(/^Aldea Inventada/)

  // Ready for the next one.
  expect(field('Lugar o Plus Code')).toHaveValue('')
  expect(rows()).toEqual([])
  await press('Hecho')
  await press('No lo sé')
  await press('Guardar')
  await waitFor(async () => {
    expect(await db.trips.toArray()).toMatchObject([
      { countries: ['IT'], cities: [{ name: 'Aldea Inventada', country: 'IT', location: { lat: 42, lng: 13 } }] },
    ])
  })
  expect((await db.trips.toArray())[0].cities[0]).not.toHaveProperty('address')
  expect((await db.trips.toArray())[0].cities[0]).not.toHaveProperty('kind')
})

test.each<[SearchResult, string]>([
  [{ places: [] }, 'No hay resultados. Revisa cómo está escrito o pega su Plus Code de Google Maps.'],
  [{ problem: 'offline' }, 'Para buscar en internet hace falta conexión. Pega un Plus Code o añade solo el país y completa el viaje más tarde.'],
  [{ problem: 'unavailable' }, 'El buscador no responde. Pega un Plus Code o añade solo el país y completa el viaje más tarde.'],
])('explains that nothing was found: %j', async (answer, text) => {
  await searchTown(answer)

  expect(await screen.findByText(text)).toBeInTheDocument()
  await userEvent.type(field('Lugar o Plus Code'), 's')
  expect(screen.queryByText(text)).not.toBeInTheDocument()
})

test('lists the trips by year, from the latest, and searches in them', async () => {
  await openTrips([UNDATED, JAPAN, ITALY], [], 'Viajes')

  expect(titles()).toEqual(['2025', '2018', 'Sin fecha'])
  expect(rows()).toEqual(['Roma y Florencia 🇮🇹Italia · 5 al 10 oct · 6 días', 'Luna de miel 🇯🇵Japón', 'Francia 🇫🇷'])

  await userEvent.type(field('Buscar en tus viajes'), 'japon')
  expect(rows()).toEqual(['Luna de miel 🇯🇵Japón'])
  expect(field('Buscar en tus viajes')).toHaveFocus()
  // Enter only hides the keyboard.
  await userEvent.type(field('Buscar en tus viajes'), '{Enter}')
  expect(field('Buscar en tus viajes')).not.toHaveFocus()
  expect(rows()).toEqual(['Luna de miel 🇯🇵Japón'])
  await userEvent.type(field('Buscar en tus viajes'), 'x')
  expect(screen.getByText('Ningún viaje coincide con la búsqueda.')).toBeInTheDocument()

  // A new one is always seen.
  await press('Añadir viaje')
  await choose('granada')
  await press('No lo sé')
  await press('Guardar')
  await waitFor(() => { expect(rows()).toHaveLength(4) })
})

test('edits a trip starting from its data', async () => {
  await openTrips([{ ...JAPAN, id: 'a', notes: 'Volver' }], [], 'Viajes')

  await press(/^Luna de miel/)
  await press('Editar')
  expect(await heading('Editar viaje')).toBeInTheDocument()
  expect(field('Nombre del viaje')).toHaveValue('Luna de miel')
  expect(field('Año del viaje')).toHaveValue('2018')
  expect(screen.queryByRole('button', { name: 'Guardar y añadir otro' })).not.toBeInTheDocument()
  await userEvent.clear(field('Nombre del viaje'))
  await choose('roma')
  await press('Guardar')

  expect(await heading('Tokio y Roma')).toBeInTheDocument()
  await press('Viajes')
  expect(rows()).toEqual(['Tokio y Roma 🇯🇵🇮🇹Japón e Italia'])
  const saved = await db.trips.get('a')
  expect(saved).toMatchObject({ countries: ['JP', 'IT'], notes: 'Volver', dates: JAPAN.dates })
  expect(saved).not.toHaveProperty('name')
})

test('cancelling changes nothing', async () => {
  await openTrips([ITALY], [], 'Viajes')
  await press(/^Roma y Florencia/)
  await press('Editar')
  await press('Quitar Roma, Italia')
  await press('Cancelar')

  expect(await heading('Roma y Florencia')).toBeInTheDocument()
  await press('Viajes')
  expect(rows()).toEqual(['Roma y Florencia 🇮🇹Italia · 5 al 10 oct · 6 días'])
})

test('deletes a trip only if the user confirms it', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
  await openTrips([ITALY, JAPAN], [], 'Viajes')
  await press(/^Luna de miel/)
  await press('Editar')

  await press('Borrar viaje')
  expect(confirm).toHaveBeenCalledWith('¿Borrar «Luna de miel»? No se puede deshacer.')
  expect(await db.trips.count()).toBe(2)

  confirm.mockReturnValueOnce(true)
  await press('Borrar viaje')
  await waitFor(() => { expect(rows()).toEqual(['Roma y Florencia 🇮🇹Italia · 5 al 10 oct · 6 días']) })
})

test('if the trip cannot be saved, nothing that was written is lost', async () => {
  await openTrips()
  await press('Añadir viaje')
  await choose('roma')
  await press('No lo sé')
  vi.spyOn(db.trips, 'add').mockRejectedValueOnce(new Error('Disk full'))

  await press('Guardar y añadir otro')

  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar. Inténtalo de nuevo.')
  expect(button('Quitar Roma, Italia')).toBeInTheDocument()
})

test('the summary has the figures of the trips and the marked countries', async () => {
  await openTrips([ITALY, JAPAN, { ...ITALY, cities: [ROME] }], ['FR', 'GL'])

  expect(screen.getByText('3 países')).toBeInTheDocument()
  expect(screen.getByText('El 2 % de los 195 del mundo')).toBeInTheDocument()
  expect(definitions()).toEqual([
    ['Continentes', '3'], ['Otros territorios', '1'], ['Ciudades', '3'], ['Viajes', '3'],
    ['Días fuera, en 2 viajes con fechas exactas', '12'],
    ['País con más viajes', 'Italia, 2'], ['Año con más viajes', '2025, 2'], ['Ciudad más al norte', 'Florencia'],
    ['Primer viaje apuntado', 'Luna de miel, 2018'],
  ])
  expect(rows()).toEqual([
    'Europa2 de 45', 'Asia1 de 46', 'América del Norte0 de 23', 'América del Sur0 de 12', 'África0 de 54', 'Oceanía0 de 15',
    'España por provincias0 de 50', 'Imagen para compartir',
  ])
  expect(screen.getByRole('img', { name: 'Mapa del mundo con 3 países en rojo' })).toBeInTheDocument()
})

test('the summary only has what there is', async () => {
  await openTrips([], ['AQ'])

  expect(screen.getByText('0 países')).toBeInTheDocument()
  expect(definitions().map(([label]) => label)).toEqual(['Continentes', 'Otros territorios', 'Ciudades', 'Viajes'])
  expect(rows().at(-3)).toBe('AntártidaVisitada')
  expect(titles()).toEqual(['Continentes'])
})

test('the map paints the visited countries, and follows the colours of the phone', async () => {
  await openTrips([ITALY], ['FR'])

  const map = await lastMap()
  expect(map.options).toMatchObject({ interactive: false, attributionControl: false, renderWorldCopies: false })
  expect(map.options).toHaveProperty('bounds')
  expect(map.rotates).toEqual({ touch: false, keyboard: false })
  expect(JSON.stringify(map.paint.countries['fill-color'])).toContain('["literal",["IT","FR"]]],"#b3202c"')
  expect(map.paint.points['circle-color']).toEqual(map.paint.countries['fill-color'])
  // It only moves in full screen.
  act(() => { map.pressCountry('IT') })
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Viajes')

  act(() => { changeDarkMode(true) })
  expect(map.removed).toBe(true)
  expect(JSON.stringify((await lastMap()).paint.countries['fill-color'])).toContain('#d13a47')
})

test('a country opens from the large map, and coming back leaves it where it was', async () => {
  await openTrips([ITALY])
  await press('Ampliar')
  expect(await heading('Mapa de viajes')).toBeInTheDocument()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()

  let map = await lastMap()
  expect(map.options).toMatchObject({ interactive: true, center: { lat: 30, lng: 8 }, zoom: 1 })
  act(() => { map.press() })
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mapa de viajes')
  act(() => {
    map.drag({ center: { lat: 42, lng: 12 }, zoom: 4 })
    map.pressCountry('IT')
  })
  expect(await heading('Italia')).toBeInTheDocument()

  await press('Mapa')
  expect(await heading('Mapa de viajes')).toBeInTheDocument()
  map = await lastMap()
  expect(map.options).toMatchObject({ center: { lat: 42, lng: 12 }, zoom: 4 })
  // A small country is hard to press exactly.
  act(() => { map.pressCountry('VA', true) })
  expect(await heading('Ciudad del Vaticano')).toBeInTheDocument()

  await press('Mapa')
  await press('Cerrar')
  expect(await heading('Viajes')).toBeInTheDocument()
})

test('without a map, the figures and the countries still work', async () => {
  maps.fail = true
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  await openTrips([ITALY])

  expect(await screen.findByText(/No se ha podido abrir el mapa/)).toBeInTheDocument()
  expect(screen.getByText('1 país')).toBeInTheDocument()
})

test('marks and unmarks countries in the list', async () => {
  await openTrips([ITALY], [], 'Países')

  expect(titles()).toEqual(['Europa', 'América del Norte', 'América del Sur', 'Asia', 'África', 'Oceanía', 'Otros territorios'])
  expect(screen.getByText('1 de 45')).toBeInTheDocument()
  expect(button('Italia, visitado')).toHaveAttribute('aria-pressed', 'true')
  expect(button('Italia, visitado')).toBeDisabled()
  expect(button(/^Italia1 viaje$/)).toBeInTheDocument()
  expect(button('Francia, visitado')).toHaveAttribute('aria-pressed', 'false')

  await press('Francia, visitado')
  await waitFor(() => { expect(button('Francia, visitado')).toHaveAttribute('aria-pressed', 'true') })
  expect(screen.getByText('2 de 45')).toBeInTheDocument()

  await press('Visitados')
  expect(rows()).toEqual(['Francia', 'Italia1 viaje'])
  await press('Francia, visitado')
  await waitFor(() => { expect(rows()).toEqual(['Italia1 viaje']) })
  expect(await db.marks.count()).toBe(0)
})

test('searches a country, and remembers it when coming back from its page', async () => {
  await openTrips([], [], 'Países')

  await userEvent.type(field('Buscar un país'), 'PERU')
  expect(rows()).toEqual(['Perú'])
  await press('Perú')
  expect(await heading('Perú')).toBeInTheDocument()
  await press('Países')
  expect(field('Buscar un país')).toHaveValue('PERU')

  await userEvent.type(field('Buscar un país'), 'x')
  expect(screen.getByText('Ningún país coincide con la búsqueda.')).toBeInTheDocument()
  await userEvent.clear(field('Buscar un país'))
  await press('Visitados')
  expect(screen.getByText('Todavía no hay países visitados.')).toBeInTheDocument()
})

test('explains that a country could not be marked', async () => {
  await openTrips([], [], 'Países')
  vi.spyOn(db.marks, 'put').mockRejectedValueOnce(new Error('Disk full')).mockRejectedValueOnce(new Error('Disk full'))

  await press('Francia, visitado')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar el cambio. Inténtalo de nuevo.')
  await press('Francia')
  await press('Marcar como visitado')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar el cambio. Inténtalo de nuevo.')

  await press('Países')
  await press('Francia, visitado')
  await waitFor(() => { expect(button('Francia, visitado')).toHaveAttribute('aria-pressed', 'true') })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('the page of a country has its trips, its cities and when it was visited', async () => {
  await openTrips([{ ...ITALY, cities: [ROME, FLORENCE, TOKYO] }, { cities: [ROME], dates: { start: '2018', end: '2018' } }, { countries: ['IT'] }], [], 'Países')
  await press(/^Italia3 viajes$/)

  expect(await heading('Italia')).toBeInTheDocument()
  expect(screen.getByText('Europa · 3 viajes')).toBeInTheDocument()
  expect(definitions()).toEqual([['Primera vez', '2018'], ['Última vez', 'octubre de 2025'], ['Ciudades', 'Roma y Florencia']])
  expect(rows()).toEqual([
    'Roma y 2 ciudades más5 al 10 de octubre de 2025 · 6 días', 'Roma2018', 'ItaliaSin fecha',
  ])
  expect(screen.queryByRole('button', { name: /visitado/ })).not.toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Mapa de Italia' })).toBeInTheDocument()
  const { options } = await lastMap()
  const { sources } = options.style as { sources: { cities: { data: { features: { geometry: { coordinates: number[] } }[] } } } }
  expect(sources.cities.data.features.map(({ geometry }) => geometry.coordinates)).toEqual([[12.48, 41.89], [11.25, 43.78]])
  expect(options).toMatchObject({ interactive: false, renderWorldCopies: true })

  await press(/^Roma2018/)
  expect(await heading('Roma')).toBeInTheDocument()
  await press('Editar')
  await press('Cancelar')
  await press('País')
  expect(await heading('Italia')).toBeInTheDocument()
})

test('the page of a country without trips marks it and unmarks it', async () => {
  await openTrips([], [], 'Países')
  await press('Taiwán')

  expect(screen.getByText('Asia · Sin visitar')).toBeInTheDocument()
  expect(screen.getByText('Es un territorio: no cuenta entre los 195 países del mundo.')).toBeInTheDocument()
  expect(definitions()).toEqual([])
  await press('Marcar como visitado')
  expect(await screen.findByText('Asia · Visitado')).toBeInTheDocument()
  await press('Quitar de visitados')
  expect(await screen.findByText('Asia · Sin visitar')).toBeInTheDocument()
})

test('the trips stay where the user left them after visiting other tabs', async () => {
  await openTrips([ITALY], [], 'Viajes')

  await press('Ideas')
  await userEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Viajes' }))

  expect(rows()).toHaveLength(1)
})

test('a trip with many cities and without a name is short in the list, and its page says them all', async () => {
  await openTrips([{ ...ITALY, cities: [ROME, FLORENCE, TOKYO], countries: ['IT', 'JP'] }], [], 'Viajes')

  expect(rows()).toEqual(['Roma y 2 ciudades más 🇮🇹🇯🇵Italia y Japón · 5 al 10 oct · 6 días'])
  // It is still found by those that are not seen.
  await userEvent.type(field('Buscar en tus viajes'), 'florencia')
  // A screen reader does not say the flags, only the countries.
  await press('Roma y 2 ciudades másItalia y Japón · 5 al 10 oct · 6 días')
  expect(await heading('Roma y 2 ciudades más')).toBeInTheDocument()
  expect(definitions()).toEqual([['Ciudades', 'Roma, Florencia y Tokio']])

  // The name is the first thing in the form, and it takes the place of the cities.
  await press('Editar')
  expect(button('Más detalles')).toBeInTheDocument()
  expect(screen.getAllByRole('textbox')[0]).toBe(field('Nombre del viaje'))
  await userEvent.type(field('Nombre del viaje'), 'Vuelta al mundo')
  await press('Guardar')
  expect(await heading('Vuelta al mundo')).toBeInTheDocument()
  expect(definitions()).toEqual([['Ciudades', 'Roma, Florencia y Tokio']])
  await press('Viajes')
  await userEvent.clear(field('Buscar en tus viajes'))
  expect(rows()).toEqual(['Vuelta al mundo 🇮🇹🇯🇵Italia y Japón · 5 al 10 oct · 6 días'])
})

test('the page of a trip says when it was and, if it has a name, its cities', async () => {
  await openTrips([{ ...ITALY, name: 'Puente' }, UNDATED, ITALY], [], 'Viajes')

  await press(/^Puente/)
  expect(await heading('Puente')).toBeInTheDocument()
  expect(screen.getByText('Italia · 5 al 10 de octubre de 2025 · 6 días')).toBeInTheDocument()
  expect(definitions()).toEqual([['Ciudades', 'Roma y Florencia']])
  await press('Viajes')

  await press('Francia')
  expect(await heading('Francia')).toBeInTheDocument()
  expect(screen.getByText('Sin fecha')).toBeInTheDocument()
  await press('Viajes')

  await press(/^Roma y Florencia/)
  expect(await heading('Roma y Florencia')).toBeInTheDocument()
  expect(definitions()).toEqual([])
})

const TRATTORIA = samplePlace({ id: 'trattoria', name: 'Trattoria', categoryId: 'restaurant', location: { lat: 41.9, lng: 12.48 } })
const VIEWPOINT = samplePlace({ id: 'viewpoint', name: 'Mirador', categoryId: 'nature', visited: true, location: { lat: 43.78, lng: 11.25 } })
const CAFE = samplePlace({ id: 'cafe', name: 'Café Alfil', categoryId: 'cafe' })

test('the places of a trip are chosen from the nearest, and those added become visited', async () => {
  await db.places.bulkAdd([CAFE, TRATTORIA, VIEWPOINT])
  await openTrips([{ ...ITALY, id: 'a' }], [], 'Viajes')
  await press(/^Roma y Florencia/)
  expect(rows()).toEqual([])

  await press('Añadir sitios')
  expect(await heading('Sitios del viaje')).toBeInTheDocument()
  // Something is being chosen: updating the app would lose it.
  expect(screen.queryByRole('button', { name: 'Actualizar' })).not.toBeInTheDocument()
  expect(rows()).toEqual(['MiradorNaturaleza · a 0 m de Florencia', 'TrattoriaRestaurante · a 1,1 km de Roma', 'Café AlfilCafé'])
  expect(screen.getByText('Los que añadas se marcarán como visitados.')).toBeInTheDocument()
  await userEvent.type(field('Buscar en tus sitios'), 'restaurante')
  expect(rows()).toHaveLength(1)
  await press(/^Trattoria/)
  expect(button(/^Trattoria/)).toHaveAttribute('aria-pressed', 'true')
  await userEvent.type(field('Buscar en tus sitios'), 'x')
  expect(screen.getByText('Ningún sitio coincide con la búsqueda.')).toBeInTheDocument()
  await userEvent.clear(field('Buscar en tus sitios'))
  await press(/^Mirador/)
  await press(/^Café Alfil/)
  await press(/^Café Alfil/)
  expect(button(/^Café Alfil/)).toHaveAttribute('aria-pressed', 'false')
  await press('Guardar')

  expect(await heading('Roma y Florencia')).toBeInTheDocument()
  await waitFor(() => { expect(rows()).toEqual(['TrattoriaRestauranteVisitado', 'MiradorNaturalezaVisitado']) })
  expect(await db.places.get('cafe')).toMatchObject({ visited: false })

  await press('Añadir o quitar sitios')
  await press(/^Trattoria/)
  await press('Cancelar')
  expect(rows()).toHaveLength(2)
  await press('Añadir o quitar sitios')
  await press(/^Trattoria/)
  await press('Guardar')
  await waitFor(() => { expect(rows()).toEqual(['MiradorNaturalezaVisitado']) })
  expect(await db.places.get('trattoria')).toMatchObject({ visited: true })
})

test('if the places of a trip cannot be saved, the choice is not lost', async () => {
  await db.places.add(CAFE)
  await openTrips([ITALY], [], 'Viajes')
  await press(/^Roma y Florencia/)
  await press('Añadir sitios')
  await press(/^Café Alfil/)
  vi.spyOn(db.trips, 'update').mockRejectedValueOnce(new Error('Disk full'))

  await press('Guardar')

  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar. Inténtalo de nuevo.')
  expect(button(/^Café Alfil/)).toHaveAttribute('aria-pressed', 'true')
})

test('without saved places there is nothing to choose', async () => {
  await openTrips([ITALY], [], 'Viajes')
  await press(/^Roma y Florencia/)
  await press('Añadir sitios')

  expect(screen.getByText('Todavía no hay sitios guardados.')).toBeInTheDocument()
})

test('a trip opens its places and a place its trips, and each one goes back to where it was opened', async () => {
  await db.places.bulkAdd([TRATTORIA, CAFE])
  const older = { ...JAPAN, id: 'b', placeIds: ['trattoria'] }
  await openTrips([older, { ...ITALY, id: 'a', placeIds: ['trattoria', 'cafe'] }, { countries: ['PT'], id: 'c', placeIds: ['trattoria'] }], [], 'Viajes')
  await press(/^Roma y Florencia/)

  await press(/^Trattoria/)
  expect(await heading('Trattoria')).toBeInTheDocument()
  expect(titles()).toContain('Viajes en los que lo visitaste')
  expect(rows()).toEqual(['Roma y Florencia5 al 10 de octubre de 2025 · 6 días', 'Luna de miel2018', 'PortugalSin fecha'])
  await press('Editar')
  await press('Cancelar')
  await press('Editar')
  await press('Guardar')
  expect(await heading('Trattoria')).toBeInTheDocument()
  await press(/^Luna de miel/)
  expect(await heading('Luna de miel')).toBeInTheDocument()
  await press('Sitio')
  expect(await heading('Trattoria')).toBeInTheDocument()
  await press('Viaje')
  expect(await heading('Roma y Florencia')).toBeInTheDocument()

  // Deleting a place also comes back to the trip, which no longer has it.
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  await press(/^Café Alfil/)
  await press('Editar')
  await press('Borrar sitio')
  expect(await heading('Roma y Florencia')).toBeInTheDocument()
  await waitFor(() => { expect(rows()).toHaveLength(1) })
  await press('Viajes')
  expect(rows()).toHaveLength(3)
})

test('a place opened from its list says its trips, and goes back to the list', async () => {
  await db.places.add(TRATTORIA)
  await openTrips([{ ...ITALY, placeIds: ['trattoria'] }])
  await press('Sitios')
  await press(/^Trattoria/)

  await press(/^Roma y Florencia/)
  await press('Sitio')
  await press('Sitios')
  expect(await heading('Sitios')).toBeInTheDocument()
})

test('choosing where the user lives tells what is the farthest from there', async () => {
  await openTrips([ITALY, JAPAN])
  expect(definitions().map(([label]) => label)).not.toContain('Lo más lejos de casa')

  await press('Elegir mi ciudad para saber lo más lejos de casa')
  expect(await heading('Tu ciudad')).toBeInTheDocument()
  await userEvent.type(field('Ciudad'), 'japon')
  // Only cities, not countries.
  expect(await screen.findByText('No está en la lista de la app, pulsa Buscar y se mirará en internet.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Pegar' })).not.toBeInTheDocument()
  await userEvent.clear(field('Ciudad'))
  await userEvent.type(field('Ciudad'), 'granada')
  await press(/^Granada/)

  expect(await heading('Viajes')).toBeInTheDocument()
  await waitFor(() => { expect(definitions()).toContainEqual(['Lo más lejos de casa', 'Tokio, 11.071 km']) })
  expect(await db.settings.toArray()).toMatchObject([{ id: 'home', city: { name: 'Granada', country: 'ES' } }])

  await press('Cambiar mi ciudad (Granada)')
  await press('Cancelar')
  expect(button('Cambiar mi ciudad (Granada)')).toBeInTheDocument()
})

test('the user can live in a town that is not in the list', async () => {
  vi.mocked(findPlaces).mockResolvedValueOnce({ problem: 'offline' }).mockResolvedValueOnce({ problem: 'unavailable' })
    .mockResolvedValueOnce({ places: [TOWN] })
  await openTrips([ITALY])
  await press('Elegir mi ciudad para saber lo más lejos de casa')
  await userEvent.type(field('Ciudad'), 'Aldea')
  await press('Buscar')
  const advice = 'Inténtalo más tarde o elige una ciudad cercana de la lista.'
  expect(await screen.findByText(`Para buscar en internet hace falta conexión. ${advice}`)).toBeInTheDocument()
  await press('Buscar')
  expect(await screen.findByText(`El buscador no responde. ${advice}`)).toBeInTheDocument()
  // There are no places to look for in Google Maps.
  expect(screen.queryByText('¿No está?')).not.toBeInTheDocument()
  await press('Buscar')
  await userEvent.click(await screen.findByRole('button', { name: /^Aldea Inventada/ }))

  expect(await screen.findByRole('button', { name: 'Cambiar mi ciudad (Aldea Inventada)' })).toBeInTheDocument()
  expect((await db.settings.get('home'))?.city).toEqual({ name: 'Aldea Inventada', country: 'IT', location: { lat: 42, lng: 13 } })
})

test('explains that the home could not be chosen', async () => {
  vi.mocked(loadCities).mockRejectedValueOnce(new Error('Load failed'))
  await openTrips([ITALY])
  await press('Elegir mi ciudad para saber lo más lejos de casa')
  expect(await screen.findByText('No se ha podido abrir la lista de ciudades. Escribe la tuya, pulsa Buscar y se mirará en internet.')).toBeInTheDocument()
  await press('Cancelar')

  await press('Elegir mi ciudad para saber lo más lejos de casa')
  await userEvent.type(field('Ciudad'), 'granada')
  vi.spyOn(db.settings, 'put').mockRejectedValueOnce(new Error('Disk full'))
  await userEvent.click(await screen.findByRole('button', { name: /^Granada/ }))
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar. Inténtalo de nuevo.')
})

const HISTORY = [JAPAN, { countries: ['FR', 'GL'], dates: { start: '2020', end: '2020' } }, ITALY, { countries: ['MX'] }]
/** Colours of the last map: the new countries and those of before. */
const colours = async () => {
  const [, isNew, red, isOld, lighter] = (await lastMap()).paint.countries['fill-color'] as [string, unknown[], string, unknown[], string]
  const codesIn = (condition: unknown[]) => (condition[2] as [string, string[]])[1]
  return { added: codesIn(isNew), before: codesIn(isOld), red, lighter }
}

/** Opens the large map by years. */
async function openYears(trips: Partial<Trip>[] = HISTORY) {
  await openTrips(trips)
  await press('Ampliar')
  await press('Por años')
}

test('the map by years tells the new countries of each one from those of before', async () => {
  await openTrips(HISTORY)
  await press('Ampliar')
  expect(button('Todos')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('slider')).not.toBeInTheDocument()

  await press('Por años')
  expect(button('Por años')).toHaveAttribute('aria-pressed', 'true')
  expect(field('Año')).toHaveValue('2025')
  expect(screen.getByText('3 países y 1 territorio hasta entonces')).toBeInTheDocument()
  expect(screen.getByText('Nuevo: Italia')).toBeInTheDocument()
  expect(screen.getByText('Visitados antes: 3')).toBeInTheDocument()
  expect(screen.getByText('México no sale porque no tiene fecha.')).toBeInTheDocument()
  await waitFor(async () => {
    expect(await colours()).toEqual({ added: ['IT'], before: ['JP', 'FR', 'GL'], red: '#b3202c', lighter: '#e6a4a9' })
  })

  fireEvent.change(field('Año'), { target: { value: '2020' } })
  expect(screen.getByText('Nuevos: Francia y Groenlandia')).toBeInTheDocument()
  expect(await colours()).toMatchObject({ added: ['FR', 'GL'], before: ['JP'] })
  fireEvent.change(field('Año'), { target: { value: '2019' } })
  expect(screen.getByText('Ningún país nuevo')).toBeInTheDocument()
  fireEvent.change(field('Año'), { target: { value: '2018' } })
  expect(screen.getByText('1 país hasta entonces')).toBeInTheDocument()
  expect(screen.queryByText(/^Visitados antes/)).not.toBeInTheDocument()

  await press('Todos')
  expect(await colours()).toMatchObject({ added: ['JP', 'FR', 'GL', 'IT', 'MX'], before: [] })
  expect(screen.queryByRole('slider')).not.toBeInTheDocument()
})

test('a country opens from the map by years, which stays in the same year', async () => {
  await openYears()
  fireEvent.change(field('Año'), { target: { value: '2020' } })

  const map = await lastMap()
  act(() => { map.pressCountry('FR') })
  expect(await heading('Francia')).toBeInTheDocument()
  await press('Mapa')

  expect(field('Año')).toHaveValue('2020')
})

test('the years pass on their own until the last one, and can be stopped', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: new Date('2026-12-24T12:00:00'), shouldAdvanceTime: true })
  await openYears([JAPAN, { countries: ['FR'], dates: { start: '2020', end: '2020' } }])
  const year = () => (field('Año') as HTMLInputElement).value
  const pass = async (milliseconds: number) => { await act(() => vi.advanceTimersByTimeAsync(milliseconds)) }
  expect(year()).toBe('2020')

  // At the end, it starts again.
  fireEvent.click(button('Reproducir'))
  expect(year()).toBe('2018')
  await pass(1300)
  expect(year()).toBe('2019')
  fireEvent.click(button('Pausar'))
  await pass(3000)
  expect(year()).toBe('2019')

  fireEvent.click(button('Reproducir'))
  await pass(1300)
  expect(year()).toBe('2020')
  expect(button('Reproducir')).toBeInTheDocument()
  await pass(3000)
  expect(year()).toBe('2020')

  // Moving it by hand also stops it.
  fireEvent.click(button('Reproducir'))
  fireEvent.change(field('Año'), { target: { value: '2019' } })
  await pass(3000)
  expect(year()).toBe('2019')
})

test('there are no years without dates, and nothing to move with only one', async () => {
  await openTrips([UNDATED])
  await press('Ampliar')
  expect(await heading('Mapa de viajes')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Por años' })).not.toBeInTheDocument()

  await act(async () => { await db.trips.add(sampleTrip(ITALY)) })
  await userEvent.click(await screen.findByRole('button', { name: 'Por años' }))
  expect(screen.getByText('2025')).toBeInTheDocument()
  expect(screen.queryByRole('slider')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Reproducir' })).not.toBeInTheDocument()
})
