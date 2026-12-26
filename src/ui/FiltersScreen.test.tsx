import { render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeGeolocation } from '../../tests/fixtures/geolocation'
import { samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import type { Place } from '../domain/place'
import { App } from './App'

vi.mock('../platform/appUpdate', () => ({ useAppUpdate: () => ({ available: false, apply: vi.fn() }) }))

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const group = (name: string) => within(screen.getByRole('group', { name }))
const choose = (title: string, option: string) => userEvent.click(group(title).getByRole('button', { name: option }))
const names = () => screen.queryAllByRole('listitem').map((row) => row.querySelector('strong')?.textContent)

const PLACES: Partial<Place>[] = [
  { name: 'Bar Uno', categoryId: 'bar', price: 1, rating: 3, setting: 'indoor', needsBooking: false, visited: true },
  { name: 'Café Dos', categoryId: 'cafe', price: 2, rating: 5, tags: ['tranquilo'] },
  { name: 'Mercadillo', categoryId: 'market', setting: 'outdoor', dates: { end: '2026-12-21', yearly: false } },
  { name: 'Ramen', categoryId: 'restaurant', cuisine: 'Japonesa', needsBooking: true, tags: ['picante'] },
  { name: 'Senda', categoryId: 'route', routeKm: 8, routeDifficulty: 'easy', rating: 4 },
]

beforeEach(() => {
  fakeGeolocation()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 22, 12) })
})

afterEach(async () => {
  vi.useRealTimers()
  await db.delete()
  await db.open()
})

async function openWith(places: Partial<Place>[]) {
  await db.places.bulkAdd(places.map(samplePlace))
  render(<App />)
  await screen.findByRole('heading', { level: 1 })
}

test.each<[string, string, string[], string[]]>([
  ['Categoría', 'Café', ['Café Dos'], []],
  ['Estado', 'Pendientes', ['Café Dos', 'Mercadillo', 'Ramen', 'Senda'], []],
  ['Estado', 'Visitados', ['Bar Uno'], []],
  ['Precio', '€', ['Bar Uno'], ['Mercadillo', 'Ramen', 'Senda']],
  ['Valoración mínima', '4 de 5', ['Café Dos', 'Senda'], ['Mercadillo', 'Ramen']],
  ['Ambiente', 'Exterior', ['Mercadillo'], ['Café Dos', 'Ramen', 'Senda']],
  ['Reserva', 'Con reserva', ['Ramen'], ['Café Dos', 'Mercadillo', 'Senda']],
  ['Reserva', 'Sin reserva', ['Bar Uno'], ['Café Dos', 'Mercadillo', 'Senda']],
  ['Fechas', 'Disponible ahora', ['Bar Uno', 'Café Dos', 'Ramen', 'Senda'], []],
  ['Tipo de cocina', 'Japonesa', ['Ramen'], []],
  ['Distancia de la ruta', 'Hasta 5 km', [], []],
  ['Distancia de la ruta', 'Hasta 10 km', ['Senda'], []],
  ['Dificultad de la ruta', 'Fácil', ['Senda'], []],
  ['Etiquetas', 'tranquilo', ['Café Dos'], ['Bar Uno', 'Mercadillo', 'Senda']],
])('filters by %s: %s', async (title, option, matching, unknown) => {
  await openWith(PLACES)
  await press('Filtros')

  await choose(title, option)

  expect(group(title).getByRole('button', { name: option })).toHaveAttribute('aria-pressed', 'true')
  const sites = `Ver ${String(matching.length)} ${matching.length === 1 ? 'sitio' : 'sitios'}`
  await press(unknown.length ? `${sites} y ${String(unknown.length)} sin dato` : sites)
  expect(names()).toEqual([...matching, ...unknown])
  expect(button('Filtros (1)')).toBeInTheDocument()
  expect(screen.queryAllByRole('heading', { name: 'Sin dato para este filtro' })).toHaveLength(unknown.length ? 1 : 0)
})

test('adds options of one filter, combines different ones and with the search', async () => {
  await openWith(PLACES)
  await userEvent.type(screen.getByRole('searchbox'), 'o')
  await press('Filtros')
  expect(button('Ver 4 sitios')).toBeInTheDocument()

  await choose('Categoría', 'Bar')
  await choose('Categoría', 'Café')
  expect(button('Ver 2 sitios')).toBeInTheDocument()
  await choose('Valoración mínima', '4 de 5')
  await press('Ver 1 sitio')
  expect(names()).toEqual(['Café Dos'])

  await press('Filtros (3)')
  await choose('Categoría', 'Café')
  await press('Ver 0 sitios')
  expect(screen.getByText('Ningún sitio coincide. Prueba a quitar algún filtro.')).toBeInTheDocument()
  expect(button('Sorpréndeme')).toBeDisabled()
})

test('says that several filters lack data', async () => {
  await openWith(PLACES)
  await press('Filtros')
  await choose('Precio', '€€')
  await choose('Precio', '€€€')
  await press('Cerrar')

  expect(screen.getByRole('heading', { name: 'Sin dato para estos filtros' })).toBeInTheDocument()
})

test('removes a filter by pressing it again, choosing "Todos" or clearing them all, but keeps the search', async () => {
  await openWith(PLACES)
  await userEvent.type(screen.getByRole('searchbox'), 'o')
  await press('Filtros')
  expect(group('Estado').getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')

  await choose('Precio', '€')
  await choose('Precio', '€')
  await choose('Estado', 'Visitados')
  await choose('Estado', 'Todos')
  await choose('Estado', 'Todos')
  await choose('Fechas', 'Disponible ahora')
  await choose('Fechas', 'Disponible ahora')
  expect(button('Ver 4 sitios')).toBeInTheDocument()

  await choose('Etiquetas', 'tranquilo')
  await choose('Categoría', 'Bar')
  await press('Limpiar')
  await press('Ver 4 sitios')
  expect(button('Filtros')).toBeInTheDocument()
  expect(screen.getByRole('searchbox')).toHaveValue('o')
})

test('the quick buttons show what is active and filter the pending ones at once', async () => {
  await openWith(PLACES)
  for (const name of ['Categoría', 'Pendientes', 'Precio']) expect(button(name)).toHaveAttribute('aria-pressed', 'false')

  await press('Pendientes')
  expect(button('Pendientes')).toHaveAttribute('aria-pressed', 'true')
  expect(names()).not.toContain('Bar Uno')
  await press('Pendientes')
  expect(names()).toContain('Bar Uno')

  await press('Categoría')
  await choose('Categoría', 'Bar')
  await press('Cerrar')
  await press('Precio')
  await choose('Precio', '€')
  await press('Cerrar')
  expect(button('Categoría')).toHaveAttribute('aria-pressed', 'true')
  expect(button('Precio')).toHaveAttribute('aria-pressed', 'true')
  expect(button('Pendientes')).toHaveAttribute('aria-pressed', 'false')
  expect(names()).toEqual(['Bar Uno'])
})

test('surprises only with places that surely meet the filters', async () => {
  await openWith(PLACES)
  await press('Filtros')
  await choose('Precio', '€')
  await press('Cerrar')
  vi.spyOn(Math, 'random').mockReturnValue(0.99)

  await press('Sorpréndeme')

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bar Uno')
})

test('keeps the filters after opening a place, but a new place clears them', async () => {
  await openWith(PLACES)
  await press('Pendientes')
  await press(/Café Dos/)
  await press('Sitios')
  expect(button('Filtros (1)')).toBeInTheDocument()

  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await userEvent.type(screen.getByLabelText('Nombre'), 'Museo')
  await press('Guardar')
  await screen.findByRole('heading', { level: 1, name: 'Museo' })
  await press('Sitios')

  expect(button('Filtros')).toBeInTheDocument()
  expect(names()).toHaveLength(6)
})

test('offers only the options that some place has, and those still chosen', async () => {
  await openWith([{ id: 'bar', name: 'Bar' }])
  await press('Filtros')
  for (const name of ['Tipo de cocina', 'Distancia de la ruta', 'Dificultad de la ruta', 'Etiquetas']) {
    expect(screen.queryByRole('group', { name })).not.toBeInTheDocument()
  }

  await db.places.update('bar', { cuisine: 'Griega', tags: ['terraza'], routeKm: 5, routeDifficulty: 'hard' })
  await waitFor(() => { expect(screen.getByRole('group', { name: 'Etiquetas' })).toBeInTheDocument() })
  await choose('Tipo de cocina', 'Griega')
  await choose('Etiquetas', 'terraza')
  await choose('Dificultad de la ruta', 'Difícil')
  await db.places.clear()
  await waitFor(() => { expect(button('Ver 0 sitios')).toBeInTheDocument() })

  // They can still be removed one by one.
  for (const [title, option] of [['Tipo de cocina', 'Griega'], ['Etiquetas', 'terraza'], ['Dificultad de la ruta', 'Difícil']]) {
    await choose(title, option)
    expect(screen.queryByRole('group', { name: title })).not.toBeInTheDocument()
  }
})

const options = (title: string) => group(title).getAllByRole('button').map((option) => option.textContent)

test('each filter leaves only the options that the places of the others have', async () => {
  await openWith(PLACES)
  await press('Filtros')
  expect(options('Etiquetas')).toEqual(['picante', 'tranquilo'])

  await choose('Categoría', 'Café')
  expect(options('Etiquetas')).toEqual(['tranquilo'])
  for (const name of ['Tipo de cocina', 'Distancia de la ruta', 'Dificultad de la ruta']) {
    expect(screen.queryByRole('group', { name })).not.toBeInTheDocument()
  }
  await choose('Categoría', 'Ruta')
  expect(options('Dificultad de la ruta')).toEqual(['Fácil'])
  await choose('Categoría', 'Café')
  expect(screen.queryByRole('group', { name: 'Etiquetas' })).not.toBeInTheDocument()

  // These are always whole.
  expect(options('Categoría')).toHaveLength(12)
  expect(options('Precio')).toHaveLength(4)
  await press('Limpiar')
  expect(options('Etiquetas')).toEqual(['picante', 'tranquilo'])
})

test('a chosen tag stays, although the next filter leaves no place with it', async () => {
  await openWith(PLACES)
  await press('Filtros')
  await choose('Etiquetas', 'picante')
  await choose('Categoría', 'Café')

  expect(group('Etiquetas').getByRole('button', { name: 'picante' })).toHaveAttribute('aria-pressed', 'true')
  expect(button('Ver 0 sitios')).toBeInTheDocument()

  await choose('Etiquetas', 'picante')
  expect(options('Etiquetas')).toEqual(['tranquilo'])
  expect(button('Ver 1 sitio')).toBeInTheDocument()
})

test('offers only what the places of the search have', async () => {
  await openWith(PLACES)
  await userEvent.type(screen.getByRole('searchbox'), 'ramen')
  await press('Filtros')

  expect(options('Etiquetas')).toEqual(['picante'])
})
