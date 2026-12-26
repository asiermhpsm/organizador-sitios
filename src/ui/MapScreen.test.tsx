import { act, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { changeVisibility, fakeGeolocation, type DeviceAnswer } from '../../tests/fixtures/geolocation'
import { maps, resetMaps } from '../../tests/fixtures/maplibre'
import { sampleIdea } from '../../tests/fixtures/ideas'
import { samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import { useAppUpdate } from '../platform/appUpdate'
import { App } from './App'

vi.mock('maplibre-gl', () => import('../../tests/fixtures/maplibre'))
vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))

let requests: DeviceAnswer[]
let changeDarkMode: (dark: boolean) => void

beforeEach(() => {
  resetMaps()
  requests = fakeGeolocation().requests
  changeDarkMode = fakeDarkMode()
  vi.mocked(useAppUpdate).mockReturnValue({ available: false, apply: vi.fn() })
})

afterEach(async () => {
  await db.delete()
  await db.open()
})

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const heading = () => screen.getByRole('heading', { level: 1 })
const rows = () => screen.queryAllByRole('listitem').map((row) => row.textContent)
const lastMap = () => maps.created[maps.created.length - 1]
/** Names of the circles of the map, which are the only buttons with a comma or that join places. */
const pins = () => screen.queryAllByRole('button', { name: /, (pendiente|visitado)$| juntos$/ })
  .map((pin) => pin.getAttribute('aria-label'))

/** Answers the last time the app asked where the user is. */
const answerLocation = (action: (request: DeviceAnswer) => void) => act(async () => {
  action(requests[requests.length - 1])
  await Promise.resolve()
})

/** Opens the map with these places saved. */
async function openMap(...places: Parameters<typeof samplePlace>[0][]) {
  await db.places.bulkAdd(places.map(samplePlace))
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Mapa' }))
  // The drawing is asked for once the map is ready.
  if (!maps.fail) await waitFor(() => { expect(maps.created[0].styles).toHaveLength(1) })
  await act(() => Promise.resolve())
}

const CAFE = { name: 'Café Alfil', categoryId: 'cafe', location: { lat: 40.41, lng: -3.7 }, price: 1 as const, rating: 4 as const }
const BAR = { name: 'Bar Torre', categoryId: 'bar', location: { lat: 40.5, lng: -3.7 }, visited: true }
const LOST = { name: 'Sin sitio' }

test('changes between the list and the map, with the bottom bar in sight', async () => {
  await openMap(CAFE, BAR)

  expect(heading()).toHaveTextContent('Mapa')
  expect(pins()).toEqual(['Café Alfil, Café, pendiente', 'Bar Torre, Bar, visitado'])
  expect(button('Sitios')).toHaveAttribute('aria-current', 'page')

  await press('Lista')
  expect(heading()).toHaveTextContent('Sitios')
  expect(rows()).toHaveLength(2)
  expect(lastMap().removed).toBe(true)
})

test('the map cannot be turned, and speaks Spanish', async () => {
  await openMap()

  expect(lastMap().options).toMatchObject({
    maxZoom: 18, dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: true },
    locale: { 'Map.Title': 'Mapa', 'AttributionControl.ToggleAttribution': 'Créditos del mapa' },
  })
  expect(lastMap().rotates).toEqual({ touch: false, keyboard: false })
})

test('opens in the user and their nearest places, and follows them until the map is moved', async () => {
  await openMap(CAFE, BAR)
  // Without a position it shows both places.
  expect(lastMap().center.lat).toBeCloseTo(40.455, 3)
  expect(screen.queryByRole('img', { name: 'Tu ubicación' })).not.toBeInTheDocument()

  await answerLocation((request) => { request.succeed(40.2, -3.7) })
  expect(lastMap().center.lat).toBeCloseTo(40.35, 2)
  expect(screen.getByRole('img', { name: 'Tu ubicación' }).parentElement?.dataset.at).toBe('40.2,-3.7')

  act(() => { lastMap().drag({ center: { lat: 41, lng: -3 }, zoom: 10 }) })
  act(() => { changeVisibility('visible') })
  await answerLocation((request) => { request.succeed(40.3, -3.7) })
  expect(lastMap().center).toEqual({ lat: 41, lng: -3 })
  expect(screen.getByRole('img', { name: 'Tu ubicación' }).parentElement?.dataset.at).toBe('40.3,-3.7')
})

test('centres on the user, coming closer only when they are far', async () => {
  await openMap(CAFE)
  expect(screen.queryByRole('button', { name: 'Centrar en mi ubicación' })).not.toBeInTheDocument()
  await answerLocation((request) => { request.succeed(40.2, -3.7) })

  act(() => { lastMap().drag({ center: { lat: 41, lng: -3 }, zoom: 10 }) })
  await press('Centrar en mi ubicación')
  expect(lastMap()).toMatchObject({ center: { lat: 40.2, lng: -3.7 }, zoom: 14 })

  act(() => { lastMap().drag({ center: { lat: 41, lng: -3 }, zoom: 16 }) })
  await press('Centrar en mi ubicación')
  expect(lastMap()).toMatchObject({ center: { lat: 40.2, lng: -3.7 }, zoom: 16 })
})

test('a place shows its card, the card opens the place, and going back keeps the map as it was', async () => {
  await openMap(CAFE, BAR)
  await answerLocation((request) => { request.succeed(40.413, -3.7) })
  act(() => { lastMap().drag({ center: { lat: 40.4, lng: -3.71 }, zoom: 11 }) })

  await press(/^Café Alfil,/)
  expect(button(/^Café Alfil,/)).toHaveAttribute('aria-pressed', 'true')
  expect(button(/^Bar Torre,/)).toHaveAttribute('aria-pressed', 'false')
  expect(rows()).toEqual(['Café AlfilCafé · € · ★ 4330 mPendiente'])
  expect(lastMap()).toMatchObject({ center: { lat: 40.4, lng: -3.71 }, zoom: 11 })

  await userEvent.click(within(screen.getByRole('listitem')).getByRole('button'))
  expect(heading()).toHaveTextContent('Café Alfil')
  await press('Mapa')

  expect(heading()).toHaveTextContent('Mapa')
  expect(maps.created).toHaveLength(2)
  expect(lastMap()).toMatchObject({ center: { lat: 40.4, lng: -3.71 }, zoom: 11, movements: [] })
  expect(rows()).toHaveLength(1)

  act(() => { lastMap().press() })
  expect(rows()).toEqual([])
})

test('opening a place from the first view also keeps it, even if the user moves', async () => {
  await openMap(CAFE, BAR)
  await answerLocation((request) => { request.succeed(40.413, -3.7) })
  const { center, zoom } = lastMap()

  await press(/^Café Alfil,/)
  act(() => { changeVisibility('visible') })
  await answerLocation((request) => { request.succeed(41, -3.7) })

  expect(lastMap().center.lat).toBeCloseTo(center.lat, 9)
  expect(lastMap().zoom).toBe(zoom)
})

test('the map moves up when the card would cover the place', async () => {
  await openMap(CAFE)
  // The invented map measures 600 pixels, one thousandth of a degree each: the place is at 550 and must go to 450.
  act(() => { lastMap().drag({ center: { lat: 40.66, lng: -3.7 }, zoom: 10 }) })

  await press(/^Café Alfil,/)

  expect(lastMap().center.lat).toBeCloseTo(40.56, 9)
  expect(lastMap().center.lng).toBeCloseTo(-3.7, 9)
})

test('only draws the places around what is seen, and the others when the map reaches them', async () => {
  await openMap(CAFE, { ...BAR, location: { lat: 40.41, lng: 3 } })

  act(() => { lastMap().drag({ center: { lat: 40.41, lng: -3.7 }, zoom: 11 }) })
  expect(pins()).toEqual(['Café Alfil, Café, pendiente'])

  act(() => { lastMap().drag({ center: { lat: 40.41, lng: 3 } }) })
  expect(pins()).toEqual(['Bar Torre, Bar, visitado'])
})

test('places that touch are joined, and pressing them comes closer until they come apart', async () => {
  await openMap(CAFE, { ...BAR, location: { lat: 40.411, lng: -3.7 } })
  act(() => { lastMap().drag({ zoom: 10 }) })
  expect(pins()).toEqual(['2 sitios juntos'])
  expect(button('2 sitios juntos')).toHaveTextContent('2')

  await press('2 sitios juntos')

  expect(pins()).toHaveLength(2)
  expect(rows()).toEqual([])
  expect(lastMap().center.lat).toBeCloseTo(40.4105, 6)
})

test('places in the same point are shown in a list', async () => {
  await openMap(CAFE, { ...BAR, location: CAFE.location })

  await press('2 sitios juntos')
  expect(rows()).toEqual(['Bar TorreBarVisitado', 'Café AlfilCafé · € · ★ 4Pendiente'])
  expect(button('2 sitios juntos')).toHaveAttribute('aria-pressed', 'true')

  await userEvent.click(within(screen.getAllByRole('listitem')[1]).getByRole('button'))
  expect(heading()).toHaveTextContent('Café Alfil')
})

test('a group is red if any of its places is pending', async () => {
  const visited = { ...CAFE, visited: true }
  await openMap(CAFE, visited, { ...visited, location: BAR.location }, { ...visited, location: BAR.location })

  const groups = screen.getAllByRole('button', { name: '2 sitios juntos' })
  expect(groups.map((group) => group.classList.contains('pending'))).toEqual([true, false])
})

test('shows the places of the search and the filters, and says which ones are missing', async () => {
  await db.places.bulkAdd([CAFE, BAR, LOST, { ...CAFE, name: 'Café sin precio', price: undefined, location: BAR.location }].map(samplePlace))
  render(<App />)
  await userEvent.type(await screen.findByRole('searchbox'), 'i')
  await press('Mapa')
  await waitFor(() => { expect(pins()).toHaveLength(2) })
  expect(screen.getByText('Búsqueda: i')).toBeInTheDocument()
  expect(screen.getByText('Fuera del mapa: 1 sitio sin ubicación.')).toBeInTheDocument()

  await press('Filtros')
  expect(heading()).toHaveTextContent('Filtros')
  await press('€')
  await press('Cerrar')

  expect(heading()).toHaveTextContent('Mapa')
  expect(button('Filtros (1)')).toBeInTheDocument()
  expect(pins()).toEqual(['Café Alfil, Café, pendiente'])
  expect(screen.getByText('Fuera del mapa: 2 sitios sin dato para los filtros.')).toBeInTheDocument()

  await press('Filtros (1)')
  await press('Visitados')
  await press('Cerrar')
  expect(screen.getByText('Ningún sitio coincide.')).toBeInTheDocument()
  expect(pins()).toEqual([])
})

test('the filters keep the map that the user moved, and close the card of a place they hide', async () => {
  await openMap(CAFE, BAR)
  act(() => { lastMap().drag({ center: { lat: 40.4, lng: -3.71 }, zoom: 11 }) })
  await press(/^Café Alfil,/)

  await press('Filtros')
  await press('Visitados')
  await press('Cerrar')

  expect(lastMap()).toMatchObject({ center: { lat: 40.4, lng: -3.71 }, zoom: 11 })
  expect(pins()).toEqual(['Bar Torre, Bar, visitado'])
  expect(rows()).toEqual([])
})

test('opening the map again from the list starts from the beginning', async () => {
  await openMap(CAFE)
  await press(/^Café Alfil,/)
  act(() => { lastMap().drag({ center: { lat: 1, lng: 1 }, zoom: 3 }) })
  await press('Lista')

  await press('Mapa')

  expect(lastMap()).toMatchObject({ zoom: 15 })
  expect(lastMap().center.lat).toBeCloseTo(40.41, 6)
  expect(rows()).toEqual([])
})

test('explains how to start when there are no places', async () => {
  await openMap()

  expect(screen.getByText('Todavía no hay sitios. Pulsa el botón + para añadir el primero.')).toBeInTheDocument()
  expect(lastMap()).toMatchObject({ center: { lat: 40, lng: -3.7 }, zoom: 4.5 })
})

test('a place added from the map leads back to it', async () => {
  await openMap(BAR)
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await userEvent.type(screen.getByLabelText('Nombre'), 'Museo')
  await press('Añadir ubicación')
  await userEvent.clear(screen.getByLabelText('Nombre o Plus Code'))
  await userEvent.type(screen.getByLabelText('Nombre o Plus Code'), '40.41, -3.7{Enter}')
  await press('Guardar')
  await waitFor(() => { expect(heading()).toHaveTextContent('Museo') })

  await press('Mapa')

  expect(pins().sort()).toEqual(['Bar Torre, Bar, visitado', 'Museo, Otros, pendiente'])
})

test.each([
  ['denied', 'Sin permiso de ubicación no sales en el mapa.'],
  ['timeout', 'No se encuentra tu ubicación.'],
] as const)('says why the user is not on the map (%s) and tries again', async (reason, message) => {
  await openMap(CAFE)
  await answerLocation((request) => { request.fail(reason) })
  expect(screen.getByText(message, { exact: false })).toBeInTheDocument()

  await press('Reintentar')
  await answerLocation((request) => { request.succeed(40.413, -3.7) })

  expect(screen.queryByText(message, { exact: false })).not.toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Tu ubicación' })).toBeInTheDocument()
})

test('uses the light or dark drawing, as the phone', async () => {
  await openMap(CAFE)
  expect(lastMap().styles).toEqual(['https://tiles.openfreemap.org/styles/bright'])

  act(() => { changeDarkMode(true) })

  expect(lastMap().styles.slice(1)).toEqual(['https://tiles.openfreemap.org/styles/dark'])
  expect(maps.created).toHaveLength(1)
})

test('without connection says so, keeps the places and loads the map when it returns', async () => {
  const notice = 'Sin conexión: el mapa no se puede cargar, pero tus sitios sí salen.'
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  await openMap(CAFE)

  act(() => { lastMap().emit('error') })
  expect(screen.getByText(notice)).toBeInTheDocument()
  expect(pins()).toHaveLength(1)
  // A piece from the memory of the browser does not mean that the connection is back.
  act(() => { lastMap().emit('sourcedata', { tile: {} }) })
  expect(screen.getByText(notice)).toBeInTheDocument()

  online.mockReturnValue(true)
  act(() => { dispatchEvent(new Event('online')) })
  expect(screen.queryByText(notice)).not.toBeInTheDocument()
  expect(lastMap().styles).toHaveLength(2)
})

test('says when the service does not answer, until it does', async () => {
  const notice = 'El mapa no responde ahora, pero tus sitios sí salen.'
  await openMap(CAFE)

  act(() => { lastMap().emit('error') })
  expect(screen.getByText(notice)).toBeInTheDocument()
  // This event without a piece only announces that the drawing is being prepared.
  act(() => { lastMap().emit('sourcedata') })
  expect(screen.getByText(notice)).toBeInTheDocument()

  act(() => { lastMap().emit('sourcedata', { tile: {} }) })
  expect(screen.queryByText(notice)).not.toBeInTheDocument()
})

test('the rest of the app works when the map cannot be drawn', async () => {
  // React writes the error that the app has already handled.
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  maps.fail = true
  await openMap(CAFE)

  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido abrir el mapa.')

  await press('Lista')
  expect(rows()).toHaveLength(1)
})

test('the ideas with a shop are on the map, red until they are bought, and lead back to it', async () => {
  await db.ideas.bulkAdd([
    sampleIdea({ name: 'Libro', price: 25, recipients: ['Marta'], location: CAFE.location }),
    sampleIdea({ name: 'Taza', bought: true, location: BAR.location }),
    sampleIdea({ name: 'Solo web' }),
  ])
  await openMap()
  const idea = (name: string) => button(new RegExp(`^${name}, Idea,`))
  expect(idea('Libro')).toHaveAccessibleName('Libro, Idea, por comprar')
  expect(idea('Libro')).toHaveClass('pending')
  expect(idea('Taza')).toHaveAccessibleName('Taza, Idea, comprada')
  expect(idea('Taza')).not.toHaveClass('pending')
  // The ones without a shop are not missing from the map.
  expect(screen.queryByText(/Fuera del mapa|Todavía no hay|coincide/)).not.toBeInTheDocument()

  await userEvent.click(idea('Libro'))
  expect(rows()).toEqual(['LibroIdea · Para Marta · 25 €Por comprar'])
  await userEvent.click(within(screen.getByRole('listitem')).getByRole('button'))
  expect(heading()).toHaveTextContent('Libro')
  await press('Mapa')

  expect(heading()).toHaveTextContent('Mapa')
  expect(rows()).toHaveLength(1)
})

test.each([
  [1, 1, '1 sitio y 1 idea juntos'], [0, 2, '2 ideas juntas'], [2, 1, '2 sitios y 1 idea juntos'],
])('names a group of %i places and %i ideas', async (places, ideas, name) => {
  const { location } = CAFE
  await db.ideas.bulkAdd(Array.from({ length: ideas }, () => sampleIdea({ location })))
  await openMap(...Array.from({ length: places }, () => CAFE))

  await press(name)

  expect(rows()).toHaveLength(places + ideas)
})
