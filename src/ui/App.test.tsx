import { render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { FULL_PLACE, samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import type { PlaceData } from '../domain/place'
import { useAppUpdate } from '../platform/appUpdate'
import { App } from './App'

vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))

beforeEach(() => {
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
const field = (label: string) => screen.getByLabelText(label)
const heading = () => screen.getByRole('heading', { level: 1 })
const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent)

/** Opens the app with these places saved. */
async function openWith(...places: Parameters<typeof samplePlace>[0][]) {
  await db.places.bulkAdd(places.map(samplePlace))
  render(<App />)
  await screen.findByRole('heading', { level: 1 })
}

test('starts with an empty list that explains how to add a place', async () => {
  await openWith()

  expect(heading()).toHaveTextContent('Sitios')
  expect(screen.getByText('Todavía no hay sitios. Pulsa el botón + para añadir el primero.')).toBeInTheDocument()
  expect(button('Sitios')).toHaveAttribute('aria-current', 'page')
})

test.each([
  ['Ideas', 'Próximamente: regalos y webs que quieras recordar.'],
  ['Ajustes', 'Próximamente: categorías y copias de seguridad.'],
])('shows the %s screen, marks only its tab and returns to the places', async (name, text) => {
  await openWith()

  await press(name)
  expect(heading()).toHaveTextContent(name)
  expect(screen.getByText(text)).toBeInTheDocument()
  expect(button(name)).toHaveAttribute('aria-current', 'page')
  expect(button('Sitios')).not.toHaveAttribute('aria-current')

  await press('Sitios')
  expect(heading()).toHaveTextContent('Sitios')
})

test('lists the places by name with what is known about each one', async () => {
  await openWith(
    { name: 'Taberna', categoryId: 'restaurant', price: 2, rating: 4, visited: true },
    { name: 'Árbol', categoryId: 'deleted-category' },
  )

  expect(rows()).toEqual(['ÁrbolOtrosPendiente', 'TabernaRestaurante · €€ · ★ 4Visitado'])
  expect(screen.queryByText(/Todavía no hay sitios/)).not.toBeInTheDocument()
})

test('adds a place with only its name', async () => {
  await openWith()

  await press('Añadir sitio')
  expect(heading()).toHaveTextContent('Nuevo sitio')
  expect(button('Guardar')).toBeDisabled()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Borrar sitio' })).not.toBeInTheDocument()
  expect(screen.queryAllByRole('button', { pressed: true })).toEqual([])

  await userEvent.type(field('Nombre'), 'Café Alfil')
  await press('Guardar')

  expect(await screen.findByRole('heading', { level: 1, name: 'Café Alfil' })).toBeInTheDocument()
  expect(screen.getByText('Otros · sin ubicación')).toBeInTheDocument()
  expect(button('Pendiente')).toHaveAttribute('aria-pressed', 'true')

  await press('Sitios')
  expect(rows()).toEqual(['Café AlfilOtrosPendiente'])
})

test('adds a place with every field', async () => {
  await openWith()
  await press('Añadir sitio')

  await userEvent.type(field('Nombre'), 'Senda del Hayedo')
  await press('Ruta')
  await userEvent.type(field('Ubicación'), '40.41, -3.70')
  await press('Más detalles')
  await userEvent.type(field('Distancia de la ruta (km)'), '9,5')
  await press('Moderada')
  await press('Visitado')
  await press('€€')
  await press('4 de 5')
  await press('Exterior')
  await press('No')
  await userEvent.type(field('Etiquetas'), 'otoño{Enter}')
  await userEvent.type(field('Web'), 'senda.example')
  await userEvent.type(field('Desde'), '2026-10-01')
  await userEvent.type(field('Hasta'), '2026-11-30')
  await userEvent.click(field('Se repite cada año'))
  await userEvent.type(field('Notas'), 'Llevar agua')
  await press('Guardar')
  await screen.findByRole('heading', { level: 1, name: 'Senda del Hayedo' })

  expect(await db.places.toArray()).toMatchObject([{
    name: 'Senda del Hayedo', categoryId: 'route', location: { lat: 40.41, lng: -3.7 }, routeKm: 9.5,
    routeDifficulty: 'moderate', visited: true, price: 2, rating: 4, setting: 'outdoor', needsBooking: false,
    tags: ['otoño'], website: 'https://senda.example/', notes: 'Llevar agua',
    dates: { start: '2026-10-01', end: '2026-11-30', yearly: true },
  }])
})

test('shows everything known about a place', async () => {
  await openWith(FULL_PLACE)

  await press(/Mercadillo del Río/)

  expect(screen.getByText('Mercadillo')).toHaveClass('subtitle')
  expect(screen.getByRole('link', { name: 'Web' })).toHaveAttribute('href', 'https://mercadillo.example/puestos')
  expect(button('4 de 5')).toHaveAttribute('aria-pressed', 'true')
  expect(button('5 de 5')).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
    'Precio', 'Cocina', 'Distancia de la ruta', 'Dificultad', 'Ambiente', 'Hay que reservar', 'Fechas', 'Etiquetas',
  ])
  expect(screen.getByText(/Llevar efectivo/)).toBeInTheDocument()
})

test('hides the sections without data', async () => {
  await openWith({ name: 'Bar' })

  await press(/Bar/)

  expect(screen.queryByRole('link')).not.toBeInTheDocument()
  expect(screen.queryByRole('term')).not.toBeInTheDocument()
  expect(screen.queryByText('Notas')).not.toBeInTheDocument()
})

test('changes the state and the rating from the details', async () => {
  await openWith({ name: 'Bar' })
  await press(/Bar/)

  await press('Visitado')
  await waitFor(() => { expect(button('Visitado')).toHaveAttribute('aria-pressed', 'true') })
  await press('3 de 5')
  await waitFor(() => { expect(button('3 de 5')).toHaveAttribute('aria-pressed', 'true') })
  expect(await db.places.toArray()).toMatchObject([{ visited: true, rating: 3 }])

  await press('3 de 5')
  await waitFor(() => { expect(button('3 de 5')).toHaveAttribute('aria-pressed', 'false') })
  await press('Pendiente')
  await waitFor(() => { expect(button('Pendiente')).toHaveAttribute('aria-pressed', 'true') })
  const [saved] = await db.places.toArray()
  expect(saved).not.toHaveProperty('rating')
})

test('warns when a change cannot be saved, until one works', async () => {
  await openWith({ name: 'Bar' })
  await press(/Bar/)
  vi.spyOn(db.places, 'update').mockRejectedValueOnce(new Error('Disk full'))

  await press('Visitado')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar el cambio. Inténtalo de nuevo.')
  expect(button('Pendiente')).toHaveAttribute('aria-pressed', 'true')

  await press('Visitado')
  await waitFor(() => { expect(screen.queryByRole('alert')).not.toBeInTheDocument() })
})

test('edits a place starting from its data', async () => {
  await openWith(FULL_PLACE)
  await press(/Mercadillo del Río/)
  await press('Editar')

  expect(heading()).toHaveTextContent('Editar sitio')
  expect(field('Nombre')).toHaveValue('Mercadillo del Río')
  expect(field('Ubicación')).toHaveValue('40.41, -3.7')
  expect(button('Mercadillo')).toHaveAttribute('aria-pressed', 'true')
  expect(field('Se repite cada año')).toBeChecked()

  await userEvent.clear(field('Nombre'))
  await userEvent.type(field('Nombre'), 'Rastro')
  await press('€€')
  await press('Guardar')

  expect(await screen.findByRole('heading', { level: 1, name: 'Rastro' })).toBeInTheDocument()
  const [saved] = await db.places.toArray()
  const expected: Partial<PlaceData> = { ...FULL_PLACE, name: 'Rastro' }
  delete expected.price
  expect(saved).toMatchObject(expected)
  expect(saved).not.toHaveProperty('price')
})

test('cancelling an edit changes nothing', async () => {
  await openWith({ name: 'Bar' })
  await press(/Bar/)
  await press('Editar')
  await userEvent.type(field('Nombre'), ' nuevo')

  await press('Cancelar')

  expect(heading()).toHaveTextContent(/^Bar$/)
  expect(await db.places.toArray()).toMatchObject([{ name: 'Bar' }])
})

test('cancelling a new place returns to the same tab without saving', async () => {
  await openWith()
  await press('Ajustes')
  await press('Añadir sitio')
  await userEvent.type(field('Nombre'), 'Bar')

  await press('Cancelar')

  expect(heading()).toHaveTextContent('Ajustes')
  expect(await db.places.count()).toBe(0)
})

test('returns to the places after adding from another tab', async () => {
  await openWith()
  await press('Ajustes')
  await press('Añadir sitio')
  await userEvent.type(field('Nombre'), 'Bar')
  await press('Guardar')
  await screen.findByRole('heading', { level: 1, name: 'Bar' })

  await press('Sitios')

  expect(heading()).toHaveTextContent('Sitios')
})

test('deletes a place only after confirming', async () => {
  await openWith({ name: 'Bar' }, { name: 'Café' })
  await press(/Bar/)
  await press('Editar')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)

  await press('Borrar sitio')
  expect(confirm).toHaveBeenLastCalledWith('¿Borrar «Bar»? No se puede deshacer.')
  expect(heading()).toHaveTextContent('Editar sitio')
  expect(await db.places.count()).toBe(2)

  await press('Borrar sitio')
  expect(await screen.findByRole('heading', { level: 1, name: 'Sitios' })).toBeInTheDocument()
  await waitFor(() => { expect(rows()).toEqual(['CaféOtrosPendiente']) })
})

test('keeps what was written when it cannot be saved or deleted', async () => {
  await openWith({ name: 'Bar' })
  await press(/Bar/)
  await press('Editar')
  await userEvent.type(field('Nombre'), ' nuevo')
  vi.spyOn(db.places, 'put').mockRejectedValueOnce(new Error('Disk full'))
  vi.spyOn(db.places, 'delete').mockRejectedValueOnce(new Error('Disk full'))
  vi.spyOn(window, 'confirm').mockReturnValue(true)

  await press('Guardar')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar. Inténtalo de nuevo.')
  expect(field('Nombre')).toHaveValue('Bar nuevo')

  await press('Borrar sitio')
  await waitFor(() => {
    expect(screen.getByRole('alert')).toHaveTextContent('No se ha podido borrar. Inténtalo de nuevo.')
  })

  await press('Guardar')
  expect(await screen.findByRole('heading', { level: 1, name: 'Bar nuevo' })).toBeInTheDocument()
})

test('pressing save twice adds only one place', async () => {
  await openWith()
  await press('Añadir sitio')
  await userEvent.type(field('Nombre'), 'Bar')

  await userEvent.dblClick(button('Guardar'))

  await screen.findByRole('heading', { level: 1, name: 'Bar' })
  expect(await db.places.count()).toBe(1)
})

test('shows the list if the open place disappears', async () => {
  await openWith({ name: 'Bar' })
  await press(/Bar/)

  await db.places.clear()

  expect(await screen.findByRole('heading', { level: 1, name: 'Sitios' })).toBeInTheDocument()
  expect(screen.getByRole('navigation')).toBeInTheDocument()
})

test('warns when the data cannot be read, but the other tabs work', async () => {
  vi.spyOn(db.places, 'toArray').mockRejectedValue(new Error('Broken'))
  await openWith()

  expect(await screen.findByRole('alert')).toHaveTextContent('No se han podido leer tus sitios. Cierra la app y vuelve a abrirla.')

  await press('Ajustes')
  expect(heading()).toHaveTextContent('Ajustes')
})

test('does not offer the new version while writing', async () => {
  vi.mocked(useAppUpdate).mockReturnValue({ available: true, apply: vi.fn() })
  await openWith({ name: 'Bar' })
  expect(button('Actualizar')).toBeInTheDocument()

  await press('Añadir sitio')
  expect(screen.queryByRole('button', { name: 'Actualizar' })).not.toBeInTheDocument()
  await press('Cancelar')

  await press(/Bar/)
  expect(button('Actualizar')).toBeInTheDocument()
  await press('Editar')
  expect(screen.queryByRole('button', { name: 'Actualizar' })).not.toBeInTheDocument()
})

test('suggests the tags of other places', async () => {
  await openWith({ name: 'Bar', tags: ['tranquilo'] })
  await press('Añadir sitio')
  await press('Más detalles')

  await userEvent.click(within(screen.getByRole('group', { name: 'Etiquetas que ya usas' })).getByRole('button', { name: 'tranquilo' }))

  expect(button('Quitar etiqueta tranquilo')).toBeInTheDocument()
})
