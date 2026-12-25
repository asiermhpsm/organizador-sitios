import { render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { fakeGeolocation } from '../../tests/fixtures/geolocation'
import { FLORENCE, ROME, sampleTrip, WATERFALL } from '../../tests/fixtures/trips'
import { db } from '../data/database'
import { parseCities } from '../domain/cities'
import type { Trip } from '../domain/trip'
import { useAppUpdate } from '../platform/appUpdate'
import { loadCities } from '../platform/cityList'
import { findPlaces } from '../platform/geocoder'
import { App } from './App'

vi.mock('maplibre-gl', () => import('../../tests/fixtures/maplibre'))
vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/geocoder', () => ({ findPlaces: vi.fn() }))
vi.mock('../platform/cityList', () => ({ loadCities: vi.fn() }))

const CITIES = parseCities('CO\tMadrid\t\t4.73\t-74.26\nES\tMadrid\t\t40.42\t-3.70\tM\nIT\tRoma\t\t41.89\t12.48')
const FALL = { name: 'Cascada Inventada', address: 'Lacio, Italia', location: { lat: 42.01, lng: 13.01 }, country: 'IT' }

beforeEach(() => {
  fakeDarkMode()
  fakeGeolocation()
  vi.mocked(useAppUpdate).mockReturnValue({ available: false, apply: vi.fn() })
  vi.mocked(loadCities).mockReset().mockResolvedValue(CITIES)
  vi.mocked(findPlaces).mockReset()
})

afterEach(async () => {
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
const definitions = () => screen.queryAllByRole('term')
  .map((term, i) => [term.textContent, screen.getAllByRole('definition')[i].textContent])

async function openTrips(...trips: Partial<Trip>[]) {
  await db.trips.bulkAdd(trips.map(sampleTrip))
  render(<App />)
  await heading('Sitios')
  await press('Viajes')
}

/** Opens the search of a new trip with this text. */
async function lookFor(text: string) {
  await press('Añadir viaje')
  await press('Añadir ciudad, país o lugar')
  await userEvent.type(field('Ciudad o país'), text)
  await press('No está: buscar por internet o con un Plus Code')
  await press('Buscar')
}

/** Saves the trip that is being written and returns what it has. */
async function save() {
  await press('Hecho')
  await press('No lo sé')
  await press('Guardar')
  await heading('Viajes')
  return (await db.trips.toArray())[0]
}

test('a place that is not a town is found by its name', async () => {
  vi.mocked(findPlaces).mockResolvedValue({ places: [FALL, { ...FALL, address: '' }] })
  await openTrips()
  await lookFor('cascada inventada')
  await waitFor(() => { expect(rows()).toEqual(['Cascada InventadaOtro lugar · Lacio, Italia', 'Cascada InventadaOtro lugar']) })
  await userEvent.click(screen.getAllByRole('listitem')[0].querySelector('button') ?? document.body)

  expect(button('Quitar Cascada Inventada, Italia')).toBeInTheDocument()
  expect(await save()).toMatchObject({ countries: ['IT'], cities: [WATERFALL] })
})

test('a place can be added with its Plus Code and a name', async () => {
  await openTrips()
  await lookFor('C875+G4 Roma')
  expect(await screen.findByText('Plus Code leído: Roma, Italia.')).toBeInTheDocument()
  expect(screen.getByText('País: Italia. Si no es ese, escríbelo detrás del código y vuelve a buscar.')).toBeInTheDocument()
  expect(button('Añadir al viaje')).toBeDisabled()

  await userEvent.type(field('Nombre del lugar'), ' Mirador {Enter}')

  expect(await heading('Dónde')).toBeInTheDocument()
  expect(findPlaces).not.toHaveBeenCalled()
  const { countries, cities } = await save()
  expect(countries).toEqual(['IT'])
  expect(cities).toEqual([{
    name: 'Mirador', kind: 'place', country: 'IT',
    location: { lat: expect.closeTo(41.4138125, 6) as number, lng: expect.closeTo(12.3078125, 6) as number },
  }])
})

test('the country that is written after the code wins over the one of the map', async () => {
  await openTrips()
  await lookFor('8CGRC875+G4 Portugal')

  expect(await screen.findByText(/^País: Portugal\./)).toBeInTheDocument()
  expect(screen.getByText('Plus Code leído.')).toBeInTheDocument()

  await userEvent.clear(field('Nombre o Plus Code'))
  expect(screen.queryByText(/^País:/)).not.toBeInTheDocument()
  await userEvent.type(field('Nombre o Plus Code'), '8CGRC875+G4{Enter}')
  expect(await screen.findByText(/^País: España\./)).toBeInTheDocument()
})

test('changing the city of the code changes its country', async () => {
  await openTrips()
  await lookFor('C875+G4 Madrid')
  expect(await screen.findByText(/^País: Colombia\./)).toBeInTheDocument()

  await press('Cambiar de ciudad')
  await press('Madrid, España')

  expect(await screen.findByText(/^País: España\./)).toBeInTheDocument()
  expect(screen.getByText('Plus Code leído: Madrid, España.')).toBeInTheDocument()
})

test('the cities of the trip choose between those with the same name', async () => {
  await openTrips({ cities: [ROME], id: 'a' })
  await userEvent.click(within(screen.getByRole('group', { name: 'Qué se ve' })).getByRole('button', { name: 'Viajes' }))
  await press(/^Roma/)
  await press('Editar')
  await press('Añadir ciudad, país o lugar')
  await userEvent.type(field('Ciudad o país'), 'C875+G4 Madrid')
  await press('No está: buscar por internet o con un Plus Code')
  await press('Buscar')

  expect(await screen.findByText('Plus Code leído: Madrid, España.')).toBeInTheDocument()
})

test('explains what a code needs, and an old answer is ignored', async () => {
  await openTrips()
  await lookFor('C875+G4')
  expect(await screen.findByText(/^Falta la ciudad\. Escríbela detrás del código\./)).toBeInTheDocument()
  expect(screen.queryByLabelText('Nombre del lugar')).not.toBeInTheDocument()

  let answer: (value: Awaited<ReturnType<typeof findPlaces>>) => void = vi.fn()
  vi.mocked(findPlaces).mockReturnValue(new Promise((resolve) => { answer = resolve }))
  await userEvent.type(field('Nombre o Plus Code'), ' Aldea{Enter}')
  expect(screen.getByText('Buscando...')).toBeInTheDocument()
  await waitFor(() => { expect(findPlaces).toHaveBeenCalledWith('Aldea', undefined, true) })
  await userEvent.type(field('Nombre o Plus Code'), 's')
  answer({ places: [{ ...FALL, name: 'Aldea' }] })
  await new Promise((resolve) => { setTimeout(resolve) })
  expect(screen.queryByLabelText('Nombre del lugar')).not.toBeInTheDocument()
  expect(button('Buscar')).toBeEnabled()
})

test('the summary counts them apart, and the trip and the country write them apart', async () => {
  await openTrips({ cities: [ROME, WATERFALL, FLORENCE], id: 'a' })
  expect(definitions()).toEqual(expect.arrayContaining([['Ciudades', '2'], ['Otros lugares', '1']]))

  const part = (name: string) => within(screen.getByRole('group', { name: 'Qué se ve' })).getByRole('button', { name })
  await userEvent.click(part('Viajes'))
  expect(rows()).toEqual(['Roma y 2 lugares más 🇮🇹Italia'])
  await userEvent.type(field('Buscar en tus viajes'), 'cascada')
  await press(/^Roma y 2 lugares más/)
  expect(definitions()).toEqual([['Ciudades', 'Roma y Florencia'], ['Otros lugares', 'Cascada Inventada']])

  await press('Viajes')
  await userEvent.click(part('Países'))
  await userEvent.click(screen.getByText('Italia'))
  expect(definitions()).toEqual([['Ciudades', 'Roma y Florencia'], ['Otros lugares', 'Cascada Inventada']])
})

test('a trip only with other places has no row of cities, and lets choose the home', async () => {
  await openTrips({ cities: [WATERFALL], name: 'Escapada' })
  expect(definitions()).toEqual(expect.arrayContaining([['Ciudades', '0'], ['Otros lugares', '1']]))

  await db.settings.put({ id: 'home', city: ROME })
  await waitFor(() => { expect(definitions()).toContainEqual(['Lo más lejos de casa', 'Cascada Inventada, 46 km']) })
  expect(definitions().map(([label]) => label)).not.toContain('Ciudad más al norte')
  expect(button('Cambiar mi ciudad (Roma)')).toBeInTheDocument()

  await userEvent.click(within(screen.getByRole('group', { name: 'Qué se ve' })).getByRole('button', { name: 'Viajes' }))
  await press(/^Escapada/)
  expect(definitions()).toEqual([['Otros lugares', 'Cascada Inventada']])
})
