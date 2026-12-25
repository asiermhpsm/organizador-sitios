import { act, render, screen, waitFor } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { fakeGeolocation, type DeviceAnswer } from '../../tests/fixtures/geolocation'
import { db } from '../data/database'
import { parseCities } from '../domain/cities'
import { useAppUpdate } from '../platform/appUpdate'
import { loadCities } from '../platform/cityList'
import { findPlaces, type SearchResult } from '../platform/geocoder'
import { App } from './App'

vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/geocoder', () => ({ findPlaces: vi.fn() }))
vi.mock('../platform/cityList', () => ({ loadCities: vi.fn() }))

const CITIES = parseCities('CO\tMadrid\t\t4.73\t-74.26\nES\tMadrid\t\t40.42\t-3.70\tM\nIT\tRoma\t\t41.89\t12.48')
const ALDEA = { name: 'Aldea', address: 'España', location: { lat: 40.3, lng: -3.5 }, country: 'ES', isTown: true as const }
const PRADO = '40.413812, -3.692188'

let requests: DeviceAnswer[]

beforeEach(() => {
  fakeDarkMode()
  requests = fakeGeolocation().requests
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
const noButton = (name: string | RegExp) => screen.queryByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const field = (label: string) => screen.getByLabelText(label)
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const options = () => screen.queryAllByRole('listitem').map((row) => row.textContent)
const paste = async (label: string, text: string) => {
  await userEvent.click(field(label))
  await userEvent.paste(text)
}
const search = () => screen.queryByRole('link', { name: 'Buscar en Google Maps' })

/** Opens the form of a new place. The user is there, if it is known. */
async function openForm(user?: [lat: number, lng: number]) {
  render(<App />)
  await heading('Sitios')
  if (user) await act(async () => { requests[0].succeed(...user); await Promise.resolve() })
  await press('Añadir sitio')
}

test('a pasted code is changed for its coordinates, says what it understood and is saved', async () => {
  await openForm([40.4138, -3.7063])
  await userEvent.type(field('Nombre'), 'Museo Inventado')
  await paste('Ubicación', 'C875+G4 Madrid')

  await waitFor(() => { expect(field('Ubicación')).toHaveValue(PRADO) })
  expect(screen.getByText('Plus Code leído: Madrid, España, a 1,2 km de ti.')).toBeInTheDocument()
  expect(field('Zona o dirección')).toHaveValue('')
  expect(field('Nombre')).toHaveValue('Museo Inventado')
  expect(findPlaces).not.toHaveBeenCalled()

  await press('Guardar')
  await heading('Museo Inventado')
  expect((await db.places.toArray())[0].location).toEqual({ lat: 40.413812, lng: -3.692188 })
})

test('a code written by hand is read on leaving the box, and not before', async () => {
  await openForm()
  await userEvent.type(field('Ubicación'), 'c875+g4 madrid, españa')
  expect(field('Ubicación')).toHaveValue('c875+g4 madrid, españa')
  expect(loadCities).not.toHaveBeenCalled()

  await userEvent.tab()

  await waitFor(() => { expect(field('Ubicación')).toHaveValue(PRADO) })
  expect(screen.getByText('Plus Code leído: Madrid, España.')).toBeInTheDocument()
})

test('a pasted code without its city waits, in case the city is written after it', async () => {
  await openForm([40.5, -3.6])
  await paste('Ubicación', 'C875+G4')
  expect(field('Ubicación')).toHaveValue('C875+G4')
  await userEvent.type(field('Ubicación'), ' Roma')
  await userEvent.tab()

  await waitFor(() => { expect(field('Ubicación')).toHaveValue('41.413812, 12.307813') })
})

test('without a city, it is read near the user', async () => {
  await openForm([40.4138, -3.7063])
  await userEvent.type(field('Ubicación'), 'C875+G4')
  await userEvent.tab()

  await waitFor(() => { expect(field('Ubicación')).toHaveValue(PRADO) })
  expect(screen.getByText('Plus Code leído: a 1,2 km de ti. Si es de otra ciudad, vuelve a escribirlo con ella detrás.'))
    .toBeInTheDocument()
  expect(noButton('Cambiar de ciudad')).not.toBeInTheDocument()
})

test('if the city is missing it says so, does not save, and forgets the error once it is read', async () => {
  await openForm()
  await userEvent.type(field('Nombre'), 'Bar')
  await userEvent.type(field('Ubicación'), 'C875+G4')
  await userEvent.tab()
  expect(await screen.findByText('Falta la ciudad. Escríbela detrás del código. Ejemplo: C875+G4 Madrid')).toBeInTheDocument()
  expect(field('Ubicación')).toHaveValue('C875+G4')

  await press('Guardar')
  expect(field('Ubicación')).toHaveFocus()
  expect(field('Ubicación')).toHaveAccessibleDescription(
    'Este Plus Code no se ha podido leer. Escribe detrás su ciudad. Ejemplo: C875+G4 Madrid',
  )
  expect(await db.places.count()).toBe(0)

  await userEvent.type(field('Ubicación'), ' Madrid')
  await userEvent.tab()
  await waitFor(() => { expect(field('Ubicación')).toHaveValue('4.413813, -74.692188') })
  expect(field('Ubicación')).toBeValid()
  await press('Guardar')
  await heading('Bar')
})

test('the city can be changed for another with its name', async () => {
  await openForm([40.4138, -3.7063])
  await paste('Ubicación', 'C875+G4 Madrid')
  await press(await screen.findByRole('button', { name: 'Cambiar de ciudad' }).then(() => 'Cambiar de ciudad'))
  expect(options()).toEqual(['Madrid, Colombia'])

  await press('Madrid, Colombia')

  expect(field('Ubicación')).toHaveValue('4.413813, -74.692188')
  expect(screen.getByText(/^Plus Code leído: Madrid, Colombia, a [\d.]+ km de ti\.$/)).toBeInTheDocument()
  expect(options()).toEqual([])
  // And back.
  await press('Cambiar de ciudad')
  await press('Madrid, España')
  expect(field('Ubicación')).toHaveValue(PRADO)

  // Once the location is another one, there is nothing to change.
  await userEvent.type(field('Ubicación'), '5')
  expect(noButton('Cambiar de ciudad')).not.toBeInTheDocument()
})

test('a town with the name of a city of the list is looked for on the Internet', async () => {
  vi.mocked(findPlaces).mockResolvedValueOnce({ problem: 'offline' })
    .mockResolvedValueOnce({ places: [{ ...ALDEA, name: 'Roma', address: 'Aragón, España' }] })
  await openForm()
  await paste('Ubicación', 'C875+G4 Roma')
  await screen.findByText('Plus Code leído: Roma, Italia.')

  await press('Cambiar de ciudad')
  expect(options()).toEqual([])
  await press('Buscar otra por internet')
  expect(await screen.findByText(/^«Roma» no está en la lista de la app y para buscarlo hace falta conexión\./)).toBeInTheDocument()
  await press('Buscar otra por internet')
  await userEvent.click(await screen.findByRole('button', { name: 'Roma, Aragón, España' }))

  expect(field('Ubicación')).toHaveValue(PRADO)
  expect(vi.mocked(findPlaces).mock.calls).toEqual([['Roma', undefined, true], ['Roma', undefined, true]])
})

test('while a town is looked for nothing can be saved, and what is written later wins', async () => {
  let answer: (result: SearchResult) => void = vi.fn()
  vi.mocked(findPlaces).mockReturnValue(new Promise((resolve) => { answer = resolve }))
  await openForm()
  await userEvent.type(field('Nombre'), 'Bar')
  await paste('Ubicación', 'C875+G4 Aldea')
  expect(await screen.findByText('Leyendo el Plus Code...')).toBeInTheDocument()
  expect(button('Guardar')).toBeDisabled()
  expect(button('Usar mi ubicación actual')).toBeDisabled()

  await userEvent.clear(field('Ubicación'))
  await userEvent.type(field('Ubicación'), '1, 1')
  await act(async () => { answer({ places: [ALDEA] }); await Promise.resolve() })

  expect(field('Ubicación')).toHaveValue('1, 1')
  expect(screen.queryByText(/Plus Code leído/)).not.toBeInTheDocument()
  expect(button('Guardar')).toBeEnabled()
})

test('says that a town was not found and keeps the code, and tries again on leaving the box', async () => {
  vi.mocked(findPlaces).mockResolvedValueOnce({ problem: 'unavailable' }).mockResolvedValueOnce({ places: [ALDEA] })
  await openForm()
  await paste('Ubicación', 'C875+G4 Aldea')
  expect(await screen.findByText(/^«Aldea» no está en la lista de la app y el buscador no responde\./)).toBeInTheDocument()
  expect(field('Ubicación')).toHaveValue('C875+G4 Aldea')

  await userEvent.tab()
  await waitFor(() => { expect(field('Ubicación')).toHaveValue(PRADO) })
  expect(noButton('Cambiar de ciudad')).not.toBeInTheDocument()
})

test('each location of a place can have its code', async () => {
  await openForm()
  await userEvent.type(field('Nombre'), 'Bar')
  await paste('Ubicación', '8CGRC875+G4')
  await waitFor(() => { expect(field('Ubicación')).toHaveValue(PRADO) })
  expect(screen.getByText('Plus Code leído.')).toBeInTheDocument()

  await press('Añadir otra ubicación')
  await paste('Ubicación 2', 'C875+G4 Roma')
  await waitFor(() => { expect(field('Ubicación 2')).toHaveValue('41.413812, 12.307813') })
  await press('Guardar')
  await heading('Bar')
  expect(await db.places.toArray()).toMatchObject([
    { location: { lat: 40.413812, lng: -3.692188 }, moreLocations: [{ lat: 41.413812, lng: 12.307813 }] },
  ])
})

test('the shop of an idea can have a code too', async () => {
  render(<App />)
  await heading('Sitios')
  await press('Ideas')
  await press('Añadir idea')
  await userEvent.type(field('Nombre'), 'Libro')
  await press('Más detalles')
  await userEvent.type(field('Ubicación'), 'C875+G4')
  await press('Guardar')
  expect(await screen.findByText(/^Falta la ciudad/)).toBeInTheDocument()
  await press('Guardar')
  expect(field('Ubicación')).toBeInvalid()
  expect(search()).not.toBeInTheDocument()

  await userEvent.type(field('Tienda'), 'El Peón')
  expect(search()).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=El+Pe%C3%B3n')
  await userEvent.clear(field('Ubicación'))
  await paste('Ubicación', 'C875+G4 Madrid, España')
  await waitFor(() => { expect(field('Ubicación')).toHaveValue(PRADO) })
  expect(field('Ubicación')).toBeValid()
  await press('Guardar')
  await heading('Libro')
  expect(await db.ideas.toArray()).toMatchObject([{ shop: 'El Peón', location: { lat: 40.413812, lng: -3.692188 } }])
})

test('offers to look for the place in Google Maps once it has a name', async () => {
  await openForm()
  expect(search()).not.toBeInTheDocument()
  await userEvent.type(field('Nombre'), ' Café Inventado ')

  expect(search()).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=Caf%C3%A9+Inventado')
  expect(search()).toHaveAttribute('target', '_blank')
})
