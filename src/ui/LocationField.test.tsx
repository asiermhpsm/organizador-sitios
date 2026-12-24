import { act, render, screen, waitFor } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { fakeGeolocation, type DeviceAnswer } from '../../tests/fixtures/geolocation'
import { addPlace } from '../data/places'
import { INITIAL_CATEGORIES } from '../domain/category'
import { PlaceFormScreen } from './PlaceFormScreen'

vi.mock('../data/places', () => ({ addPlace: vi.fn(), updatePlace: vi.fn(), deletePlace: vi.fn() }))

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => userEvent.click(button(name))
const location = () => screen.getByLabelText('Ubicación')

let requests: DeviceAnswer[]
const answer = (action: () => void) => act(async () => { action(); await Promise.resolve() })

beforeEach(async () => {
  vi.mocked(addPlace).mockReset().mockResolvedValue('new-id')
  requests = fakeGeolocation().requests
  render(
    <PlaceFormScreen categories={INITIAL_CATEGORIES} knownTags={[]} onCancel={vi.fn()} onSaved={vi.fn()} onDeleted={vi.fn()} />,
  )
  await userEvent.type(screen.getByLabelText('Nombre'), 'Bar')
})

test('fills in the current position with its margin and saves it', async () => {
  expect(requests).toHaveLength(0)
  await press('Usar mi ubicación actual')
  expect(button('Buscando tu ubicación...')).toBeDisabled()
  expect(button('Guardar')).toBeDisabled()

  await answer(() => { requests[0].succeed(40.41677541, -3.70379021, 23) })
  expect(location()).toHaveValue('40.416775, -3.70379')
  expect(screen.getByText('Ubicación actual, con un margen de unos 20 m.')).toBeInTheDocument()
  expect(button('Usar mi ubicación actual')).toBeEnabled()

  await press('Guardar')
  await waitFor(() => {
    expect(addPlace).toHaveBeenCalledWith(
      expect.objectContaining({ location: { lat: 40.416775, lng: -3.70379 } }), { ids: [], added: [] },
    )
  })
})

test('never claims to be more precise than 10 metres', async () => {
  await press('Usar mi ubicación actual')
  await answer(() => { requests[0].succeed(40, -3, 3) })

  expect(screen.getByText('Ubicación actual, con un margen de unos 10 m.')).toBeInTheDocument()
})

test('replaces the coordinates that were written, and forgets the margin when they change', async () => {
  await userEvent.type(location(), '1, 1')
  await press('Usar mi ubicación actual')
  await answer(() => { requests[0].succeed(40, -3) })
  expect(location()).toHaveValue('40, -3')

  await userEvent.type(location(), '5')

  expect(location()).toHaveValue('40, -35')
  expect(screen.queryByText(/con un margen/)).not.toBeInTheDocument()
})

test('what the user writes wins over a position that arrives later', async () => {
  await press('Usar mi ubicación actual')
  await userEvent.type(location(), '1, 1')
  expect(button('Guardar')).toBeEnabled()
  expect(button('Usar mi ubicación actual')).toBeEnabled()

  await answer(() => { requests[0].succeed(40, -3) })

  expect(location()).toHaveValue('1, 1')
  expect(screen.queryByText(/con un margen/)).not.toBeInTheDocument()
})

test.each([
  ['denied', 'Rincones no tiene permiso para ver tu ubicación. Revísalo en Ajustes > Privacidad y seguridad > Localización.'],
  ['timeout', 'No se ha podido encontrar tu ubicación. Inténtalo de nuevo o pega las coordenadas.'],
] as const)('explains why there is no position (%s), keeps what was written and lets try again', async (reason, text) => {
  await userEvent.type(location(), '1, 1')
  await press('Usar mi ubicación actual')
  await answer(() => { requests[0].fail(reason) })

  expect(screen.getByText(text)).toBeInTheDocument()
  expect(location()).toHaveValue('1, 1')
  expect(button('Guardar')).toBeEnabled()

  await press('Usar mi ubicación actual')
  expect(screen.queryByText(text)).not.toBeInTheDocument()
  await answer(() => { requests[1].succeed(40, -3) })
  expect(location()).toHaveValue('40, -3')
})
