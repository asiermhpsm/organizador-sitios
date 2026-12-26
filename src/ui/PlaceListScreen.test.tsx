import { render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeGeolocation } from '../../tests/fixtures/geolocation'
import { samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import type { Place } from '../domain/place'
import { saveFile } from '../platform/files'
import { App } from './App'

vi.mock('../platform/appUpdate', () => ({ useAppUpdate: () => ({ available: false, apply: vi.fn() }) }))
vi.mock('../platform/files', () => ({ saveFile: vi.fn() }))

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => userEvent.click(button(name))
const choose = (title: string, option: string) =>
  userEvent.click(within(screen.getByRole('group', { name: title })).getByRole('button', { name: option }))

const PLACES: Partial<Place>[] = [
  { name: 'Bar Uno', categoryId: 'bar', price: 1, notes: 'Buenas tapas' },
  { name: 'Café Dos', categoryId: 'cafe', price: 2 },
  { name: 'Café Tres', categoryId: 'cafe', visited: true },
]

beforeEach(() => {
  fakeGeolocation()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 26, 12) })
  vi.mocked(saveFile).mockResolvedValue(true)
})

afterEach(async () => {
  vi.useRealTimers()
  vi.mocked(saveFile).mockReset()
  await db.delete()
  await db.open()
})

async function openList(places = PLACES) {
  await db.places.bulkAdd(places.map(samplePlace))
  render(<App />)
  await screen.findByRole('heading', { level: 1 })
  await press('Ajustes')
  await press('Lista para la IA')
}

/** The names of the places in the last list that was created. */
async function lastList() {
  const [file] = vi.mocked(saveFile).mock.lastCall ?? []
  const text = await file?.text() ?? ''
  return { file, text, names: [...text.matchAll(/^\d+\. (.*)$/gm)].map(([, name]) => name) }
}

test('creates a text file with every place', async () => {
  await openList()
  expect(screen.getByText('3 sitios')).toBeInTheDocument()

  await press('Crear la lista')

  expect(await screen.findByText('Lista creada con 3 sitios.')).toBeInTheDocument()
  const { file, text, names } = await lastList()
  expect(file).toMatchObject({ name: 'rincones-lista-2026-12-26.txt', type: 'text/plain' })
  expect(names).toEqual(['Bar Uno', 'Café Dos', 'Café Tres'])
  expect(text).toContain('Notas: Buenas tapas')
})

test('takes only the places that surely meet its filters, which are not those of the list', async () => {
  await openList()
  await press('Filtros')
  await choose('Precio', '€')
  await press('Ver 1 sitio y 1 sin dato')

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Lista para la IA')
  expect(screen.getByText('1 de 3 sitios')).toBeInTheDocument()
  expect(screen.getByText('Sin incluir: 1 sitio sin dato para estos filtros.')).toBeInTheDocument()
  expect(button('Filtros (1)')).toBeInTheDocument()
  await press('Crear la lista')
  expect(await screen.findByText('Lista creada con 1 sitio.')).toBeInTheDocument()
  expect((await lastList()).names).toEqual(['Bar Uno'])

  await press('Filtros (1)')
  await press('Cerrar')
  expect(screen.queryByText(/^Lista creada/)).not.toBeInTheDocument()

  await press('Ajustes')
  await press('Sitios')
  expect(button('Filtros')).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
})

test('the filters of the list do not change the file', async () => {
  await db.places.bulkAdd(PLACES.map(samplePlace))
  render(<App />)
  await screen.findByRole('heading', { level: 1 })
  await press('Pendientes')
  await press('Ajustes')
  await press('Lista para la IA')

  expect(screen.getByText('3 sitios')).toBeInTheDocument()
})

test('does not create an empty list', async () => {
  await openList([])

  expect(screen.getByText('0 sitios')).toBeInTheDocument()
  expect(button('Crear la lista')).toBeDisabled()
})

test('says nothing if the user closes the menu, and tells if it fails', async () => {
  await openList()
  vi.mocked(saveFile).mockResolvedValueOnce(false)
  await press('Crear la lista')
  await waitFor(() => { expect(button('Crear la lista')).toBeEnabled() })
  expect(screen.queryByText(/^Lista creada/)).not.toBeInTheDocument()

  vi.mocked(saveFile).mockRejectedValueOnce(new Error('full'))
  await press('Crear la lista')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido crear la lista. Inténtalo de nuevo.')
})
