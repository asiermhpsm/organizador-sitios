import { render, screen, waitFor } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { samplePlace } from '../../tests/fixtures/places'
import { addPlace, updatePlace } from '../data/places'
import { INITIAL_CATEGORIES } from '../domain/category'
import type { Place } from '../domain/place'
import { PlaceFormScreen } from './PlaceFormScreen'

vi.mock('../data/places', () => ({ addPlace: vi.fn(), updatePlace: vi.fn(), deletePlace: vi.fn() }))

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => userEvent.click(button(name))

function open(place?: Place, knownTags: string[] = []) {
  const onSaved = vi.fn()
  render(
    <PlaceFormScreen
      place={place}
      categories={INITIAL_CATEGORIES}
      knownTags={knownTags}
      onCancel={vi.fn()}
      onSaved={onSaved}
      onDeleted={vi.fn()}
    />,
  )
  return onSaved
}

beforeEach(() => {
  vi.mocked(addPlace).mockReset().mockResolvedValue('new-id')
  vi.mocked(updatePlace).mockReset().mockResolvedValue()
})

test('explains a wrong field, takes the user to it and saves once it is fixed', async () => {
  const onSaved = open()
  await userEvent.type(screen.getByLabelText('Nombre'), 'Bar')
  await userEvent.type(screen.getByLabelText('Ubicación'), 'Madrid')

  await press('Guardar')

  const location = screen.getByLabelText('Ubicación')
  expect(location).toHaveAccessibleDescription('No reconozco estas coordenadas. Ejemplo: 40.41, -3.70')
  expect(location).toBeInvalid()
  expect(location).toHaveFocus()
  expect(addPlace).not.toHaveBeenCalled()

  await userEvent.clear(location)
  await press('Guardar')

  await waitFor(() => { expect(onSaved).toHaveBeenCalledWith('new-id') })
})

test('opens the details when the wrong field is hidden there', async () => {
  open()
  await userEvent.type(screen.getByLabelText('Nombre'), 'Bar')
  await press('Más detalles')
  await userEvent.type(screen.getByLabelText('Web'), 'nada')
  await press('Menos detalles')
  expect(screen.queryByLabelText('Web')).not.toBeInTheDocument()

  await press('Guardar')

  expect(screen.getByLabelText('Web')).toHaveFocus()
  expect(screen.getByLabelText('Web')).toHaveAccessibleDescription('Esta dirección web no es válida.')
})

test('shows the cuisine only in restaurants and the route fields only in routes', async () => {
  open()
  await press('Más detalles')
  expect(screen.queryByLabelText('Tipo de cocina')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Distancia de la ruta (km)')).not.toBeInTheDocument()

  await press('Restaurante')
  expect(screen.getByLabelText('Tipo de cocina')).toBeInTheDocument()

  await press('Ruta')
  expect(screen.queryByLabelText('Tipo de cocina')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Distancia de la ruta (km)')).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Dificultad' })).toBeInTheDocument()
})

test('keeps showing a filled field after changing the category', async () => {
  open(samplePlace({ categoryId: 'restaurant', routeKm: 3, routeDifficulty: 'easy' }))
  await userEvent.type(screen.getByLabelText('Tipo de cocina'), 'Japonesa')

  await press('Bar')

  expect(screen.getByLabelText('Tipo de cocina')).toHaveValue('Japonesa')
  expect(screen.getByLabelText('Distancia de la ruta (km)')).toHaveValue('3')
  expect(button('Fácil')).toHaveAttribute('aria-pressed', 'true')
})

test('pressing the chosen category again leaves the place without one', async () => {
  open()
  await userEvent.type(screen.getByLabelText('Nombre'), 'Bar')
  await press('Café')
  await press('Café')

  await press('Guardar')

  expect(addPlace).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'other' }), { ids: [], added: [] })
})

test('adds and removes tags one at a time, and saves the one still being written', async () => {
  open(undefined, ['bollería', 'tranquilo'])
  await userEvent.type(screen.getByLabelText('Nombre'), 'Bar')
  await press('Más detalles')
  const tag = screen.getByLabelText('Etiquetas')
  expect(button('Añadir')).toBeDisabled()

  await userEvent.type(tag, 'ajedrez')
  await press('Añadir')
  expect(tag).toHaveValue('')
  await userEvent.type(tag, 'jazz{Enter}')
  await press('Quitar etiqueta ajedrez')
  await userEvent.type(tag, 'BOLLERIA')
  expect(button('bollería')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'tranquilo' })).not.toBeInTheDocument()

  await press('Guardar')

  expect(addPlace).toHaveBeenCalledWith(expect.objectContaining({ tags: ['jazz', 'bollería'] }), { ids: [], added: [] })
})

test('offers to repeat every year only when there are dates', async () => {
  open()
  await press('Más detalles')
  expect(screen.queryByLabelText('Se repite cada año')).not.toBeInTheDocument()

  await userEvent.type(screen.getByLabelText('Hasta'), '2026-12-31')

  expect(screen.getByLabelText('Se repite cada año')).not.toBeChecked()
})

test('editing keeps the place id', async () => {
  const onSaved = open(samplePlace({ id: 'my-place', name: 'Bar' }))

  await press('Guardar')

  await waitFor(() => { expect(onSaved).toHaveBeenCalledWith('my-place') })
  expect(updatePlace).toHaveBeenCalledWith(
    'my-place', { name: 'Bar', categoryId: 'other', tags: [], visited: false }, { ids: [], added: [] },
  )
  expect(addPlace).not.toHaveBeenCalled()
})
