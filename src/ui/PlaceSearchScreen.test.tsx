import { act, render, screen, waitFor } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { fakeGeolocation, type DeviceAnswer } from '../../tests/fixtures/geolocation'
import { addPlace } from '../data/places'
import { INITIAL_CATEGORIES } from '../domain/category'
import type { Coordinates } from '../domain/place'
import { findPlaces, type SearchResult } from '../platform/geocoder'
import { PlaceFormScreen } from './PlaceFormScreen'

vi.mock('../data/places', () => ({ addPlace: vi.fn(), updatePlace: vi.fn(), deletePlace: vi.fn() }))
vi.mock('../platform/geocoder', () => ({ findPlaces: vi.fn() }))

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => userEvent.click(button(name))
const box = () => screen.getByLabelText('Nombre o dirección')
const rows = () => screen.queryAllByRole('listitem').map((row) => row.textContent)
const heading = () => screen.getByRole('heading', { level: 1 })

const ALFIL = { name: 'Café Alfil', address: 'Calle Inventada 3, Madrid', location: { lat: 40.41, lng: -3.7 } }
const PEAK = { name: 'Pico Inventado', address: '', location: { lat: 40.9, lng: -3.9 } }

let requests: DeviceAnswer[]
/** Answers each search, in order. */
let answers: ((result: SearchResult) => void)[]
const answer = (i: number, result: SearchResult) => act(async () => { answers[i](result); await Promise.resolve() })

/** Opens the form of a new place with this name. */
async function openForm(name = '', position?: Coordinates) {
  render(
    <PlaceFormScreen
      categories={INITIAL_CATEGORIES}
      knownTags={[]}
      position={position}
      onCancel={vi.fn()}
      onSaved={vi.fn()}
      onDeleted={vi.fn()}
    />,
  )
  if (name) await userEvent.type(screen.getByLabelText('Nombre'), name)
}

beforeEach(() => {
  requests = fakeGeolocation().requests
  answers = []
  vi.mocked(addPlace).mockReset().mockResolvedValue('new-id')
  vi.mocked(findPlaces).mockReset().mockImplementation(() => new Promise((resolve) => { answers.push(resolve) }))
})

test('starts with the name of the place and searches only when asked', async () => {
  const position = { lat: 40.413, lng: -3.7 }
  await openForm(' Alfil ', position)
  await press('Buscar por nombre')
  expect(heading()).toHaveTextContent('Buscar por nombre')
  expect(box()).toHaveValue('Alfil')

  await userEvent.type(box(), ' Madrid')
  expect(findPlaces).not.toHaveBeenCalled()

  await press('Buscar')
  expect(vi.mocked(findPlaces).mock.calls).toEqual([['Alfil Madrid', position, false]])
  expect(screen.getByText('Buscando...')).toBeInTheDocument()
  expect(button('Buscar')).toBeDisabled()

  await answer(0, { places: [ALFIL, PEAK] })
  expect(screen.queryByText('Buscando...')).not.toBeInTheDocument()
  expect(button('Buscar')).toBeEnabled()
  expect(rows()).toEqual(['Café AlfilCalle Inventada 3, Madrid330 m', 'Pico Inventado57 km'])
})

test('Enter searches too, and hides the keyboard', async () => {
  await openForm('Alfil')
  await press('Buscar por nombre')

  await userEvent.type(box(), '{Enter}')

  expect(findPlaces).toHaveBeenCalledExactlyOnceWith('Alfil', undefined, false)
  expect(box()).not.toHaveFocus()
})

test('does not search without text', async () => {
  await openForm()
  await press('Buscar por nombre')
  expect(button('Buscar')).toBeDisabled()

  await userEvent.type(box(), '  {Enter}')

  expect(button('Buscar')).toBeDisabled()
  expect(findPlaces).not.toHaveBeenCalled()
})

test('shows no distance when the position is unknown', async () => {
  await openForm('Alfil')
  await press('Buscar por nombre')
  await press('Buscar')
  await answer(0, { places: [ALFIL] })

  expect(rows()).toEqual(['Café AlfilCalle Inventada 3, Madrid'])
})

test('choosing fills in only the location with its address, and what was written is kept', async () => {
  await openForm('Mi café')
  await press('Bar')
  await press('Más detalles')
  await userEvent.type(screen.getByLabelText('Notas'), 'Prestan tableros')
  await userEvent.type(screen.getByLabelText('Etiquetas'), 'ajedrez')
  await press('Buscar por nombre')
  await press('Buscar')
  await answer(0, { places: [PEAK, ALFIL] })

  await userEvent.click(screen.getByRole('button', { name: /Café Alfil/ }))

  expect(heading()).toHaveTextContent('Nuevo sitio')
  expect(screen.getByLabelText('Nombre')).toHaveValue('Mi café')
  expect(screen.getByLabelText('Ubicación')).toHaveValue('40.41, -3.7')
  expect(screen.getByText('Elegido: Café Alfil, Calle Inventada 3, Madrid')).toBeInTheDocument()

  await press('Guardar')
  await waitFor(() => {
    expect(addPlace).toHaveBeenCalledWith({
      name: 'Mi café', categoryId: 'bar', tags: ['ajedrez'], visited: false, notes: 'Prestan tableros',
      location: { lat: 40.41, lng: -3.7, label: 'Calle Inventada 3, Madrid' },
    }, { ids: [], added: [] })
  })
})

test.each(['', '  '])('choosing fills in the name when it is empty ("%s")', async (name) => {
  await openForm(name)
  await press('Buscar por nombre')
  await userEvent.type(box(), 'alfil')
  await press('Buscar')
  await answer(0, { places: [ALFIL] })

  await userEvent.click(screen.getByRole('button', { name: /Café Alfil/ }))

  expect(screen.getByLabelText('Nombre')).toHaveValue('Café Alfil')
  expect(button('Guardar')).toBeEnabled()
})

test('names what was chosen even without address, until the coordinates change', async () => {
  await openForm('Pico')
  await press('Buscar por nombre')
  await press('Buscar')
  await answer(0, { places: [PEAK] })
  await userEvent.click(screen.getByRole('button', { name: /Pico Inventado/ }))
  expect(screen.getByText('Elegido: Pico Inventado')).toBeInTheDocument()

  await userEvent.type(screen.getByLabelText('Ubicación'), '1')

  expect(screen.queryByText(/^Elegido/)).not.toBeInTheDocument()
})

test('choosing removes the warning about wrong coordinates', async () => {
  await openForm('Alfil')
  await userEvent.type(screen.getByLabelText('Ubicación'), 'Madrid')
  await press('Guardar')
  expect(screen.getByLabelText('Ubicación')).toBeInvalid()

  await press('Buscar por nombre')
  await press('Buscar')
  await answer(0, { places: [ALFIL] })
  await userEvent.click(screen.getByRole('button', { name: /Café Alfil/ }))

  expect(screen.getByLabelText('Ubicación')).toBeValid()
  expect(screen.queryByText(/No reconozco/)).not.toBeInTheDocument()
})

test('cancelling changes nothing, even if the answer arrives later', async () => {
  await openForm('Alfil')
  await userEvent.type(screen.getByLabelText('Ubicación'), '1, 1')
  await press('Buscar por nombre')
  await press('Buscar')

  await press('Cancelar')
  await answer(0, { places: [ALFIL] })

  expect(heading()).toHaveTextContent('Nuevo sitio')
  expect(screen.getByLabelText('Nombre')).toHaveValue('Alfil')
  expect(screen.getByLabelText('Ubicación')).toHaveValue('1, 1')
})

test('the current position does not replace a chosen place when it arrives later', async () => {
  await openForm('Alfil')
  await press('Usar mi ubicación actual')
  await press('Buscar por nombre')
  await press('Buscar')
  await answer(0, { places: [ALFIL] })
  await userEvent.click(screen.getByRole('button', { name: /Café Alfil/ }))

  await act(async () => { requests[0].succeed(1, 1); await Promise.resolve() })

  expect(screen.getByLabelText('Ubicación')).toHaveValue('40.41, -3.7')
  expect(screen.getByText(/^Elegido: Café Alfil/)).toBeInTheDocument()
  expect(button('Usar mi ubicación actual')).toBeEnabled()
  expect(button('Guardar')).toBeEnabled()
})

test('a late answer does not replace a later search', async () => {
  await openForm('Pico')
  await press('Buscar por nombre')
  await press('Buscar')
  await userEvent.clear(box())
  await userEvent.type(box(), 'Alfil')
  expect(screen.queryByText('Buscando...')).not.toBeInTheDocument()
  await press('Buscar')

  await answer(0, { places: [PEAK] })
  expect(rows()).toEqual([])
  expect(screen.getByText('Buscando...')).toBeInTheDocument()

  await answer(1, { places: [ALFIL] })
  expect(rows()).toEqual(['Café AlfilCalle Inventada 3, Madrid'])
})

test.each([
  [{ places: [] }, 'No hay resultados. Prueba con menos palabras o añade la ciudad.'],
  [{ problem: 'offline' }, 'Para buscar hace falta conexión. Puedes guardar el sitio sin ubicación y añadirla más tarde.'],
  [{ problem: 'unavailable' }, 'El buscador no responde. Inténtalo más tarde o pega las coordenadas.'],
] as const)('explains %j and lets try again', async (result, message) => {
  await openForm('Alfil')
  await press('Buscar por nombre')
  await press('Buscar')
  await answer(0, result as SearchResult)
  expect(screen.getByText(message)).toBeInTheDocument()

  await press('Buscar')
  expect(screen.queryByText(message)).not.toBeInTheDocument()
  await answer(1, { places: [ALFIL] })
  expect(rows()).toHaveLength(1)
})

test('credits OpenStreetMap', async () => {
  await openForm()
  await press('Buscar por nombre')

  expect(screen.getByRole('link', { name: 'OpenStreetMap' }))
    .toHaveAttribute('href', 'https://www.openstreetmap.org/copyright')
})
