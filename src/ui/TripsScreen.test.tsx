import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { fakeGeolocation } from '../../tests/fixtures/geolocation'
import { maps, resetMaps } from '../../tests/fixtures/maplibre'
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
  await press('Añadir ciudad o país')
  for (const text of texts) {
    await userEvent.type(field('Ciudad o país'), text)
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
  await waitFor(() => { expect(rows()).toEqual(['RomaItalia y Japón · 5 al 10 oct · 6 días']) })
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
  await press('Más detalles')
  await userEvent.type(field('Nombre del viaje'), 'Escapada')
  await press('Guardar y añadir otro')

  expect(await screen.findByText('Guardado: Escapada.')).toBeInTheDocument()
  expect(button('Año')).toHaveAttribute('aria-pressed', 'true')
  expect(field('Año del viaje')).toHaveValue('')
  expect(screen.queryByLabelText('Nombre del viaje')).not.toBeInTheDocument()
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

  await waitFor(() => { expect(rows()).toEqual(['RomaItalia · octubre']) })
})

test('a city is added once, and the search is empty for the next one', async () => {
  await openTrips()
  await press('Añadir viaje')
  await press('Añadir ciudad o país')

  await userEvent.type(field('Ciudad o país'), 'rom')
  expect(await screen.findByText('Ciudad · Italia')).toBeInTheDocument()
  await press(/^Roma/)
  expect(field('Ciudad o país')).toHaveValue('')
  await userEvent.type(field('Ciudad o país'), 'roma')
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
  await press('Añadir ciudad o país')
  expect(screen.getByText('Abriendo la lista de ciudades...')).toBeInTheDocument()

  await act(async () => {
    fail(new Error('Load failed'))
    await Promise.resolve()
  })
  expect(screen.getByText('No se ha podido abrir la lista de ciudades. Puedes añadir países.')).toBeInTheDocument()

  await userEvent.type(field('Ciudad o país'), 'portugal')
  await press(/^Portugal/)
  await press('Quitar Portugal')
  expect(screen.queryByRole('button', { name: 'Quitar Portugal' })).not.toBeInTheDocument()
})

const TOWN = { name: 'Aldea Inventada', address: 'Italia', location: { lat: 42, lng: 13 }, country: 'IT' }

/** Opens the search of a town on the Internet, with this answer. */
async function searchTown(answer: SearchResult) {
  vi.mocked(findPlaces).mockResolvedValue(answer)
  await openTrips()
  await press('Añadir viaje')
  await press('Añadir ciudad o país')
  expect(screen.queryByRole('button', { name: /buscar un pueblo/ })).not.toBeInTheDocument()
  await userEvent.type(field('Ciudad o país'), ' Aldea ')
  expect(await screen.findByText('No está en la lista.')).toBeInTheDocument()
  await press('No está: buscar un pueblo por internet')
  expect(await heading('Buscar un pueblo')).toBeInTheDocument()
  expect(findPlaces).not.toHaveBeenCalled()
  await press('Buscar')
}

test('a town that is not in the list is looked for on the Internet, without saying where the user is', async () => {
  await searchTown({ places: [{ ...TOWN, name: 'Sin país', country: undefined }, { ...TOWN, country: 'XX' }, TOWN] })

  expect(vi.mocked(findPlaces).mock.calls).toEqual([['Aldea', undefined, true]])
  await waitFor(() => { expect(rows()).toEqual(['Aldea InventadaItalia']) })
  await press(/^Aldea Inventada/)

  expect(await heading('Dónde')).toBeInTheDocument()
  await press('Hecho')
  await press('No lo sé')
  await press('Guardar')
  await waitFor(async () => {
    expect(await db.trips.toArray()).toMatchObject([
      { countries: ['IT'], cities: [{ name: 'Aldea Inventada', country: 'IT', location: { lat: 42, lng: 13 } }] },
    ])
  })
  expect((await db.trips.toArray())[0].cities[0]).not.toHaveProperty('address')
})

test.each<[SearchResult, string]>([
  [{ places: [] }, 'No hay resultados. Revisa cómo está escrito.'],
  [{ problem: 'offline' }, 'Para buscar hace falta conexión. Puedes añadir solo el país y completar el viaje más tarde.'],
  [{ problem: 'unavailable' }, 'El buscador no responde. Inténtalo más tarde o añade solo el país.'],
])('explains that no town was found: %j', async (answer, text) => {
  await searchTown(answer)

  expect(await screen.findByText(text)).toBeInTheDocument()
  await press('Cancelar')
  expect(await heading('Dónde')).toBeInTheDocument()
})

test('lists the trips by year, from the latest, and searches in them', async () => {
  await openTrips([UNDATED, JAPAN, ITALY], [], 'Viajes')

  expect(titles()).toEqual(['2025', '2018', 'Sin fecha'])
  expect(rows()).toEqual(['Roma y FlorenciaItalia · 5 al 10 oct · 6 días', 'Luna de mielJapón', 'Francia'])

  await userEvent.type(field('Buscar en tus viajes'), 'japon')
  expect(rows()).toEqual(['Luna de mielJapón'])
  expect(field('Buscar en tus viajes')).toHaveFocus()
  // Enter only hides the keyboard.
  await userEvent.type(field('Buscar en tus viajes'), '{Enter}')
  expect(field('Buscar en tus viajes')).not.toHaveFocus()
  expect(rows()).toEqual(['Luna de mielJapón'])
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
  expect(await heading('Editar viaje')).toBeInTheDocument()
  expect(field('Nombre del viaje')).toHaveValue('Luna de miel')
  expect(field('Año del viaje')).toHaveValue('2018')
  expect(screen.queryByRole('button', { name: 'Guardar y añadir otro' })).not.toBeInTheDocument()
  await userEvent.clear(field('Nombre del viaje'))
  await choose('roma')
  await press('Guardar')

  await waitFor(() => { expect(rows()).toEqual(['Tokio y RomaJapón e Italia']) })
  const saved = await db.trips.get('a')
  expect(saved).toMatchObject({ countries: ['JP', 'IT'], notes: 'Volver', dates: JAPAN.dates })
  expect(saved).not.toHaveProperty('name')
})

test('cancelling changes nothing', async () => {
  await openTrips([ITALY], [], 'Viajes')
  await press(/^Roma y Florencia/)
  await press('Quitar Roma, Italia')
  await press('Cancelar')

  expect(rows()).toEqual(['Roma y FlorenciaItalia · 5 al 10 oct · 6 días'])
})

test('deletes a trip only if the user confirms it', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
  await openTrips([ITALY, JAPAN], [], 'Viajes')
  await press(/^Luna de miel/)

  await press('Borrar viaje')
  expect(confirm).toHaveBeenCalledWith('¿Borrar «Luna de miel»? No se puede deshacer.')
  expect(await db.trips.count()).toBe(2)

  confirm.mockReturnValueOnce(true)
  await press('Borrar viaje')
  await waitFor(() => { expect(rows()).toEqual(['Roma y FlorenciaItalia · 5 al 10 oct · 6 días']) })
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
  ])
  expect(rows()).toEqual([
    'Europa2 de 45', 'Asia1 de 46', 'América del Norte0 de 23', 'América del Sur0 de 12', 'África0 de 54', 'Oceanía0 de 15',
  ])
  expect(screen.getByRole('img', { name: 'Mapa del mundo con 3 países en rojo' })).toBeInTheDocument()
})

test('the summary only has what there is', async () => {
  await openTrips([], ['AQ'])

  expect(screen.getByText('0 países')).toBeInTheDocument()
  expect(definitions().map(([label]) => label)).toEqual(['Continentes', 'Otros territorios', 'Ciudades', 'Viajes'])
  expect(rows().at(-1)).toBe('AntártidaVisitada')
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
    'Roma, Florencia y Tokio5 al 10 de octubre de 2025 · 6 días', 'Roma2018', 'ItaliaSin fecha',
  ])
  expect(screen.queryByRole('button', { name: /visitado/ })).not.toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Mapa de Italia' })).toBeInTheDocument()
  const { options } = await lastMap()
  const { sources } = options.style as { sources: { cities: { data: { features: { geometry: { coordinates: number[] } }[] } } } }
  expect(sources.cities.data.features.map(({ geometry }) => geometry.coordinates)).toEqual([[12.48, 41.89], [11.25, 43.78]])
  expect(options).toMatchObject({ interactive: false, renderWorldCopies: true })

  await press(/^Roma2018/)
  expect(await heading('Editar viaje')).toBeInTheDocument()
  await press('Cancelar')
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
