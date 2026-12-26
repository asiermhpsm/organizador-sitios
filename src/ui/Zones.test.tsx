import { act, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { fakeGeolocation, type DeviceAnswer } from '../../tests/fixtures/geolocation'
import { sampleIdea } from '../../tests/fixtures/ideas'
import { maps, resetMaps } from '../../tests/fixtures/maplibre'
import { samplePlace } from '../../tests/fixtures/places'
import { sampleTrip } from '../../tests/fixtures/trips'
import { db } from '../data/database'
import { parseCities } from '../domain/cities'
import type { FoundPlace } from '../domain/geocoding'
import { useAppUpdate } from '../platform/appUpdate'
import { loadCities } from '../platform/cityList'
import { findPlaces } from '../platform/geocoder'
import { App } from './App'

vi.mock('maplibre-gl', () => import('../../tests/fixtures/maplibre'))
vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/geocoder', () => ({ findPlaces: vi.fn() }))
vi.mock('../platform/cityList', () => ({ loadCities: vi.fn() }))

const CITIES = parseCities('ES\tVilla Norte\t\t41\t-3.7\nES\tVilla Sur\t\t39\t-3.7\tTO\tToledo')
const SOL: FoundPlace = { name: 'Sol', address: 'Madrid, España', location: { lat: 40.5, lng: -3.7 }, country: 'ES', tag: 'place neighbourhood' }
const HERE = { lat: 40.413, lng: -3.7 }

const PLACES = [
  { id: 'cafe', name: 'Café Alfil', categoryId: 'cafe', location: { lat: 40.41, lng: -3.7 } },
  { id: 'bar', name: 'Bar Torre', categoryId: 'bar', location: { lat: 40.51, lng: -3.7 } },
  { id: 'two', name: 'Café Luna', categoryId: 'cafe', location: { lat: 40.42, lng: -3.7 }, moreLocations: [{ lat: 40.55, lng: -3.7, label: 'Norte' }] },
]

let requests: DeviceAnswer[]

beforeEach(() => {
  resetMaps()
  fakeDarkMode()
  requests = fakeGeolocation().requests
  vi.mocked(useAppUpdate).mockReturnValue({ available: false, apply: vi.fn() })
  vi.mocked(loadCities).mockReset().mockResolvedValue(CITIES)
  vi.mocked(findPlaces).mockReset().mockResolvedValue({ places: [SOL] })
})

afterEach(async () => {
  await db.delete()
  await db.open()
})

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const box = () => screen.getByLabelText('Ciudad, barrio o dirección')
const heading = () => screen.getByRole('heading', { level: 1 })
const rows = () => screen.queryAllByRole('listitem').map((row) => row.textContent)
const lastMap = () => maps.created[maps.created.length - 1]

/** Opens the app with the places above. Without an answer, it does not know where the user is. */
async function openList(answer?: (request: DeviceAnswer) => void) {
  await db.places.bulkAdd(PLACES.map(samplePlace))
  render(<App />)
  await screen.findByText('Café Alfil')
  if (!answer) return
  await act(async () => {
    answer(requests[requests.length - 1])
    await Promise.resolve()
  })
}
const isHere = (request: DeviceAnswer) => { request.succeed(HERE.lat, HERE.lng) }

/** Chooses the zone that is found on the Internet. */
async function chooseSol() {
  await press('Elegir otra zona')
  await userEvent.type(box(), 'sol')
  await press('Buscar')
  await userEvent.click(await screen.findByRole('button', { name: /^Sol/ }))
}

test('orders the list from another zone, and returns to where the user is', async () => {
  await openList(isHere)
  expect(heading()).toHaveTextContent('Cerca de ti')
  expect(rows()).toEqual(['Café AlfilCafé330 mPendiente', 'Café LunaCafé · 2 ubicaciones780 mPendiente', 'Bar TorreBar11 kmPendiente'])

  await chooseSol()

  expect(heading()).toHaveTextContent('Cerca de Sol')
  expect(screen.getByText('Distancias desde Sol, Madrid, España')).toBeInTheDocument()
  expect(rows()).toEqual(['Bar TorreBar1,1 kmPendiente', 'Café LunaCafé · 2 ubicaciones5,6 kmPendiente', 'Café AlfilCafé10 kmPendiente'])

  await press('Volver a mi ubicación')
  expect(heading()).toHaveTextContent('Cerca de ti')
  expect(screen.queryByText(/^Distancias desde/)).not.toBeInTheDocument()
  expect(rows()[0]).toBe('Café AlfilCafé330 mPendiente')
})

test('a city of the list needs no Internet, and countries are not offered', async () => {
  await openList(isHere)
  await press('Elegir otra zona')
  expect(heading()).toHaveTextContent('Otra zona')

  await userEvent.type(box(), 'villa')
  expect(rows()).toEqual(['Villa NorteCiudad · España', 'Villa SurCiudad · Toledo, España'])
  await userEvent.clear(box())
  await userEvent.type(box(), 'españa')
  expect(rows()).toEqual([])
  await userEvent.clear(box())
  await userEvent.type(box(), 'villa sur')
  await press(/^Villa Sur/)

  expect(heading()).toHaveTextContent('Cerca de Villa Sur')
  expect(screen.getByText('Distancias desde Villa Sur, Toledo')).toBeInTheDocument()
  expect(findPlaces).not.toHaveBeenCalled()
})

test('searches on the Internet around the user, and admits places whose country is unknown', async () => {
  vi.mocked(findPlaces).mockResolvedValue({ places: [{ ...SOL, address: '', country: undefined }] })
  await openList(isHere)

  await chooseSol()

  expect(findPlaces).toHaveBeenCalledWith('sol', HERE, false)
  expect(screen.getByText('Distancias desde Sol')).toBeInTheDocument()
})

test('cancelling keeps the zone that there was', async () => {
  await openList(isHere)
  await press('Elegir otra zona')
  await press('Cancelar')
  expect(heading()).toHaveTextContent('Cerca de ti')

  await chooseSol()
  await press('Elegir otra zona')
  await press('Cancelar')
  expect(heading()).toHaveTextContent('Cerca de Sol')
})

test('explains what can be done without connection, or without the list of cities', async () => {
  vi.mocked(loadCities).mockRejectedValue(new Error('No list'))
  vi.mocked(findPlaces).mockResolvedValue({ problem: 'offline' })
  await openList()
  await press('Elegir otra zona')
  expect(await screen.findByText(/^No se ha podido abrir la lista de ciudades\. Escribe la zona, pulsa Buscar/)).toBeInTheDocument()

  await userEvent.type(box(), 'sol{Enter}')
  expect(await screen.findByText(/^Para buscar en internet hace falta conexión\. Inténtalo más tarde o elige una ciudad cercana/)).toBeInTheDocument()
})

test('works without permission to know where the user is, and then there is nothing to warn about', async () => {
  await openList((request) => { request.fail('denied') })
  expect(heading()).toHaveTextContent('Sitios')
  expect(screen.getByText(/^Sin permiso de ubicación/)).toBeInTheDocument()

  await chooseSol()
  expect(findPlaces).toHaveBeenCalledWith('sol', undefined, false)
  expect(rows()[0]).toBe('Bar TorreBar1,1 kmPendiente')
  expect(screen.queryByText(/^Sin permiso de ubicación/)).not.toBeInTheDocument()
  await press('Mapa')
  expect(screen.queryByText(/^Sin permiso de ubicación/)).not.toBeInTheDocument()

  await press('Volver a mi ubicación')
  expect(screen.getByText(/^Sin permiso de ubicación/)).toBeInTheDocument()
  await press('Lista')
  expect(heading()).toHaveTextContent('Sitios')
})

test('there is nothing to choose while there are no places', async () => {
  render(<App />)
  await screen.findByText(/^Todavía no hay sitios/)

  expect(screen.queryByRole('button', { name: 'Elegir otra zona' })).not.toBeInTheDocument()
})

test('the page of a place says from where its distance is, and orders its locations from there', async () => {
  await openList(isHere)
  await press(/^Café Luna/)
  expect(screen.getByText('Café · a 780 m')).toBeInTheDocument()
  await press('Sitios')

  await chooseSol()
  await press(/^Café Luna/)

  expect(screen.getByText('Café · a 5,6 km de Sol')).toBeInTheDocument()
  expect(rows()).toEqual(['Norte 5,6 km', '40.42, -3.7 8,9 km'])
  expect(screen.getByRole('link', { name: 'Cómo llegar' }))
    .toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=40.55%2C+-3.7')
})

test('the zone is only for the places: ideas and trips are still measured from the user', async () => {
  await db.ideas.add(sampleIdea({ id: 'idea', name: 'Libro', location: { lat: 40.4, lng: -3.7 } }))
  await db.trips.add(sampleTrip({ id: 'trip', name: 'Verano', placeIds: ['cafe'] }))
  await openList(isHere)
  await chooseSol()

  await press(/^Libro/)
  expect(screen.getByText('Idea · a 11 km de Sol')).toBeInTheDocument()
  await press('Sitios')

  await userEvent.click(screen.getByRole('button', { name: 'Ideas' }))
  await press(/^Libro/)
  expect(screen.getByText('Idea · a 1,4 km')).toBeInTheDocument()
  await press('Ideas')

  await press('Viajes')
  await userEvent.click(within(screen.getByRole('group', { name: 'Qué se ve' })).getByRole('button', { name: 'Viajes' }))
  await press(/Verano/)
  await press(/^Café Alfil/)
  expect(screen.getByText('Café · a 330 m')).toBeInTheDocument()
})

test('the map opens in the zone with its nearest places, and the user is still on it', async () => {
  // With them, the five nearest places to the zone are around it.
  await db.places.bulkAdd([[40.49, -3.71], [40.49, -3.69], [40.5, -3.71], [40.5, -3.69]].map(([lat, lng], i) => (
    samplePlace({ id: `around-${String(i)}`, name: `Vecino ${String(i)}`, location: { lat, lng } })
  )))
  await openList(isHere)
  await chooseSol()
  await press('Mapa')
  await waitFor(() => { expect(maps.created).toHaveLength(1) })
  await act(() => Promise.resolve())

  expect(screen.getByText('Distancias desde Sol, Madrid, España')).toBeInTheDocument()
  expect(lastMap().center.lat).toBeCloseTo(40.5, 3)
  expect(screen.getByRole('img', { name: 'Tu ubicación' })).toBeInTheDocument()
  await press('Bar Torre, Bar, pendiente')
  expect(rows()).toEqual(['Bar TorreBar1,1 kmPendiente'])
})

test('returning to the user from the map also takes the map there', async () => {
  await db.places.bulkAdd([-5, -4, -3, -2, -1].map((far) => samplePlace({
    id: `near-${String(far)}`, name: `Cercano ${String(far)}`, location: { lat: HERE.lat + far / 1000, lng: -3.7 },
  })))
  await openList(isHere)
  await chooseSol()
  await press('Mapa')
  await waitFor(() => { expect(maps.created).toHaveLength(1) })
  act(() => { lastMap().drag({ center: { lat: 43, lng: -3 }, zoom: 9 }) })
  await press('Volver a mi ubicación')

  // The last five places are around the user, and nothing else is needed to see them.
  expect(lastMap().center.lat).toBeCloseTo(HERE.lat, 1)
  expect(lastMap().center.lng).toBeCloseTo(-3.7)
  await press('Lista')
  expect(heading()).toHaveTextContent('Cerca de ti')
})

test('the list starts at the top in each zone', async () => {
  await openList(isHere)
  const list = () => screen.getAllByRole('list')[0].parentElement ?? document.body
  list().scrollTop = 50
  list().dispatchEvent(new Event('scroll'))

  await chooseSol()

  expect(list().scrollTop).toBe(0)
})
