import { act, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { fakeGeolocation, type DeviceAnswer } from '../../tests/fixtures/geolocation'
import { sampleIdea } from '../../tests/fixtures/ideas'
import { samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import { draftsDb } from '../data/drafts'
import { parseCities } from '../domain/cities'
import type { Idea } from '../domain/idea'
import { useAppUpdate } from '../platform/appUpdate'
import { loadCities } from '../platform/cityList'
import { readCopiedText } from '../platform/clipboard'
import { findPlaces } from '../platform/geocoder'
import { App } from './App'

vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/geocoder', () => ({ findPlaces: vi.fn() }))
vi.mock('../platform/cityList', () => ({ loadCities: vi.fn() }))
vi.mock('../platform/clipboard', () => ({ readCopiedText: vi.fn() }))

const CITIES = parseCities('CO\tMadrid\t\t4.73\t-74.26\nES\tMadrid\t\t40.42\t-3.70\tM\nIT\tRoma\t\t41.89\t12.48')
const PEON = { name: 'El Peón', address: 'Calle Inventada 3, Madrid', location: { lat: 40.41, lng: -3.7 }, tag: 'shop games' }
const TORRE = { name: 'La Torre', address: '', location: { lat: 40.42, lng: -3.7 }, tag: 'shop toys' }
const CODE = { lat: 40.413812, lng: -3.692188 }

let requests: DeviceAnswer[]

beforeEach(() => {
  fakeDarkMode()
  requests = fakeGeolocation().requests
  vi.mocked(useAppUpdate).mockReturnValue({ available: false, apply: vi.fn() })
  vi.mocked(loadCities).mockReset().mockResolvedValue(CITIES)
  vi.mocked(readCopiedText).mockReset()
  vi.mocked(findPlaces).mockReset().mockResolvedValue({ places: [PEON, TORRE] })
})

afterEach(async () => {
  await db.delete()
  await db.open()
  await draftsDb.drafts.clear()
})

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const noButton = (name: string | RegExp) => screen.queryByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const field = (label: string) => screen.getByLabelText(label)
const box = () => screen.getByLabelText('Nombre o Plus Code')
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const shopName = () => screen.queryByLabelText('Nombre de la tienda')
/** What the form says of the shop, without its title. */
const shop = async () => (await screen.findByRole('region', { name: 'Tienda' })).textContent.replace(/^Tienda/, '')
/** The row of a result. */
const choose = async (name: string) => userEvent.click(
  within((await screen.findByText(name)).closest('li') as HTMLElement).getByRole('button'),
)

/** Opens the tab of the ideas. The user is there, if it is known. */
async function openIdeas(user?: [lat: number, lng: number], ideas: Partial<Idea>[] = []) {
  await db.ideas.bulkAdd(ideas.map(sampleIdea))
  render(<App />)
  await heading('Sitios')
  if (user) await act(async () => { requests[0].succeed(...user); await Promise.resolve() })
  await press('Ideas')
}

/** Starts an idea with its name, and opens the search of its shop. */
async function openShop(user?: [lat: number, lng: number]) {
  await openIdeas(user)
  await press('Añadir idea')
  await userEvent.type(field('Nombre'), 'Libro')
  await press('Añadir tienda')
  await heading('Tienda')
}

/** Opens the only idea to edit it. */
async function edit(idea: Partial<Idea>, user?: [lat: number, lng: number]) {
  await openIdeas(user, [{ name: 'Libro', ...idea }])
  await press(/^Libro/)
  await press('Editar')
}

async function save() {
  await press('Guardar')
  await heading('Libro')
  const [{ shop: name, location }] = await db.ideas.toArray()
  return { name, location }
}

test('a shop is found by its name, says what and where it is, and is saved without its address', async () => {
  await openShop([40.413, -3.7])
  expect(noButton('Más detalles')).not.toBeInTheDocument()
  await userEvent.type(box(), 'peon{Enter}')
  expect(await screen.findByText('Tienda de juegos · Calle Inventada 3, Madrid')).toBeInTheDocument()
  await choose('El Peón')

  expect(await shop()).toBe('El Peón Calle Inventada 3, Madrid · A 330 m de tiCambiar')
  expect(shopName()).not.toBeInTheDocument()
  expect(field('Nombre')).toHaveValue('Libro')
  expect(vi.mocked(findPlaces).mock.calls).toEqual([['peon', { lat: 40.413, lng: -3.7 }]])
  expect(await save()).toStrictEqual({ name: 'El Peón', location: { lat: 40.41, lng: -3.7 } })
})

test('the places already saved are not offered as shops', async () => {
  await db.places.add(samplePlace({ name: 'El Peón Negro' }))
  await openShop()
  await userEvent.type(box(), 'peon{Enter}')

  expect(await screen.findByText('La Torre')).toBeInTheDocument()
  expect(screen.queryByText('Ya lo tienes guardado')).not.toBeInTheDocument()
})

test('a shop with its location is changed for another one, with its name', async () => {
  await edit({ shop: 'El Peón', location: PEON.location })
  expect(await shop()).toBe('El Peón Con ubicaciónCambiar')
  await press('Cambiar la tienda')
  expect(box()).toHaveValue('')
  await userEvent.type(box(), 'torre{Enter}')
  await choose('La Torre')

  expect(await shop()).toBe('La Torre Con ubicaciónCambiar')
  expect(await save()).toStrictEqual({ name: 'La Torre', location: TORRE.location })
})

test('the name that the user gave to a shop is not changed by finding where it is', async () => {
  await edit({ shop: 'La de Ana' })
  expect(await shop()).toBe('La de Ana Sin ubicaciónCambiar')
  await press('Cambiar la tienda')
  expect(box()).toHaveValue('La de Ana')
  await press('Buscar')
  await choose('El Peón')
  expect(await shop()).toBe('La de Ana Calle Inventada 3, MadridCambiar')

  // Neither if it is written afterwards.
  await press('Cambiar la tienda')
  await userEvent.clear(field('Nombre de la tienda'))
  await userEvent.type(field('Nombre de la tienda'), 'La de Luis')
  await userEvent.type(box(), 'torre{Enter}')
  await choose('La Torre')
  expect(await shop()).toBe('La de Luis La TorreCambiar')
  expect(await save()).toStrictEqual({ name: 'La de Luis', location: TORRE.location })
})

test('a shop can have only its name', async () => {
  await openShop()
  await press(/^Escribirla a mano/)
  expect(shopName()).toHaveValue('')
  expect(button('Añadir ubicación')).toBeInTheDocument()
  await userEvent.type(field('Nombre de la tienda'), 'La de Ana')
  // It stays where it is while it is written.
  expect(shopName()).toHaveValue('La de Ana')

  expect(await save()).toStrictEqual({ name: 'La de Ana', location: undefined })
})

test('without connection, what was looked for is kept as the name', async () => {
  vi.mocked(findPlaces).mockResolvedValue({ problem: 'offline' })
  await openShop()
  await userEvent.type(box(), 'La Torre{Enter}')
  expect(await screen.findByText(
    'Para buscar por el nombre hace falta conexión. Pega su Plus Code o guarda la tienda sin ubicación.',
  )).toBeInTheDocument()
  await press('Guardar «La Torre» sin ubicación')

  expect(await shop()).toBe('La Torre Sin ubicaciónCambiar')
  // It was only what was looked for, so a result can say it better.
  vi.mocked(findPlaces).mockResolvedValue({ places: [PEON] })
  await press('Cambiar la tienda')
  await press('Buscar')
  await choose('El Peón')
  expect(await save()).toStrictEqual({ name: 'El Peón', location: PEON.location })
})

test('a code asks for the name of the shop, which can be left empty', async () => {
  await openShop([40.4138, -3.7063])
  vi.mocked(readCopiedText).mockResolvedValue('C875+G4 Madrid')
  await press('Pegar')

  expect(await shop()).toBe('Plus Code de Madrid, España A 1,2 km de tiCambiarCambiar de ciudadNombre de la tienda')
  expect(await save()).toStrictEqual({ name: undefined, location: CODE })
  // The name can still be written another day.
  await press('Editar')
  expect(await shop()).toBe('40.413812, -3.692188 A 1,2 km de tiCambiarNombre de la tienda')
  await userEvent.type(field('Nombre de la tienda'), 'El Peón')
  expect(await save()).toStrictEqual({ name: 'El Peón', location: CODE })
})

test('the city of the code can be changed', async () => {
  await openShop()
  await userEvent.type(box(), 'C875+G4 Madrid{Enter}')
  await screen.findByText('Plus Code de Madrid, Colombia')
  await press('Cambiar de ciudad')
  await press('Madrid, España')

  expect(await shop()).toMatch(/^Plus Code de Madrid, España /)
  expect(await save()).toMatchObject({ location: CODE })
})

test('a town with the name of a city of the list is looked for on the Internet', async () => {
  const village = { name: 'Roma', address: 'Aragón, España', location: { lat: 40.3, lng: -3.5 }, country: 'ES', isTown: true as const }
  vi.mocked(findPlaces).mockResolvedValueOnce({ problem: 'offline' }).mockResolvedValueOnce({ places: [village] })
  await openShop()
  await userEvent.type(box(), 'C875+G4 Roma{Enter}')
  await screen.findByText('Plus Code de Roma, Italia')
  await press('Cambiar de ciudad')
  await press('Buscar otra por internet')
  expect(await screen.findByText(/^«Roma» no está en la lista de la app y para buscarlo hace falta conexión\./)).toBeInTheDocument()

  await press('Buscar otra por internet')
  await userEvent.click(await screen.findByRole('button', { name: 'Roma, Aragón, España' }))
  expect(await shop()).toMatch(/^Plus Code de Roma, Aragón, España/)
  expect(await save()).toMatchObject({ location: CODE })
  expect(vi.mocked(findPlaces).mock.calls).toEqual([['Roma', undefined, true], ['Roma', undefined, true]])
})

test('a code without its city is read near the user, and says so', async () => {
  await openShop([40.4138, -3.7063])
  await userEvent.type(box(), 'C875+G4{Enter}')

  expect(await screen.findByText('Si es de otra ciudad, vuelve a escribirlo con ella detrás.')).toBeInTheDocument()
  expect(await save()).toMatchObject({ location: CODE })
})

test('the name with which the user went to Google Maps is the one of the shop', async () => {
  vi.mocked(findPlaces).mockResolvedValue({ places: [] })
  await openShop()
  await userEvent.type(box(), 'La Torre{Enter}')
  const link = await screen.findByRole('link', { name: /^Buscar «La Torre» en Google Maps/ })
  expect(link).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=La+Torre')
  await userEvent.click(link)
  vi.mocked(readCopiedText).mockResolvedValue('C875+G4 Madrid, España')
  await press('Pegar')

  expect(await shop()).toBe('La Torre Plus Code de Madrid, EspañaCambiarCambiar de ciudad')
  expect(await save()).toStrictEqual({ name: 'La Torre', location: CODE })
})

test('changing the location with a code keeps the name', async () => {
  await edit({ shop: 'El Peón', location: PEON.location })
  await press('Cambiar la tienda')
  expect(screen.getByRole('link', { name: /^Buscar en Google Maps/ }))
    .toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=El+Pe%C3%B3n')
  await userEvent.type(box(), 'C875+G4 Madrid, España{Enter}')

  expect(await shop()).toMatch(/^El Peón Plus Code de Madrid, España/)
  expect(await save()).toStrictEqual({ name: 'El Peón', location: CODE })
})

test('the shop can be where the user is now', async () => {
  await openShop()
  await press(/^Estoy aquí ahora/)
  await act(async () => { requests[requests.length - 1].succeed(40.41677541, -3.70379021, 23); await Promise.resolve() })

  expect(await shop()).toBe('Tu ubicación actual Con un margen de unos 20 mCambiarNombre de la tienda')
  await userEvent.type(field('Nombre de la tienda'), 'El Peón')
  expect(await save()).toStrictEqual({ name: 'El Peón', location: { lat: 40.416775, lng: -3.70379 } })
})

test('the coordinates that are written say where it is', async () => {
  await openShop()
  await userEvent.type(box(), '40.41, -3.70{Enter}')

  expect(await shop()).toBe('40.41, -3.7 CambiarNombre de la tienda')
})

test('a shop is removed whole', async () => {
  await edit({ shop: 'El Peón', location: PEON.location })
  await press('Cambiar la tienda')
  // What is erased by hand does not take away what is on the screen.
  await userEvent.clear(field('Nombre de la tienda'))
  expect(shopName()).toBeInTheDocument()
  await press('Quitar la tienda')

  expect(button('Añadir tienda')).toBeInTheDocument()
  expect(await save()).toStrictEqual({ name: undefined, location: undefined })
})

test('going back changes nothing, and a shop without name asks for it', async () => {
  await openShop()
  await press('Atrás')
  expect(button('Añadir tienda')).toBeInTheDocument()
  expect(field('Nombre')).toHaveValue('Libro')

  await press('Añadir tienda')
  await userEvent.type(box(), 'peon{Enter}')
  await choose('El Peón')
  await press('Cambiar la tienda')
  await userEvent.clear(field('Nombre de la tienda'))
  await press('Atrás')
  expect(await shop()).toBe('Calle Inventada 3, Madrid CambiarNombre de la tienda')
})

test('what was left written before this version is continued, with its shop', async () => {
  const form = {
    name: '', recipients: [], occasions: [], price: '', website: '', shop: '', coordinates: '', bought: false, notes: '',
  }
  await draftsDb.drafts.add({
    id: 'old', savedAt: 1, kind: 'idea', before: { form, texts: {}, photos: [] },
    written: { form: { ...form, name: 'Libro', shop: 'El Peón', coordinates: '40.41, -3.7' }, texts: {}, photos: [] },
  })
  await openIdeas()
  await userEvent.click(await screen.findByRole('button', { name: 'Seguir' }))

  expect(await shop()).toBe('El Peón Con ubicaciónCambiar')
  expect(await save()).toStrictEqual({ name: 'El Peón', location: PEON.location })
  await waitFor(async () => { expect(await draftsDb.drafts.count()).toBe(0) })
})
