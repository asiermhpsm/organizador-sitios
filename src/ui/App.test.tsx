import { act, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { changeVisibility, fakeGeolocation, type DeviceAnswer } from '../../tests/fixtures/geolocation'
import { FULL_PLACE, samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import type { PlaceData } from '../domain/place'
import { useAppUpdate } from '../platform/appUpdate'
import { shareText } from '../platform/share'
import { App } from './App'

vi.mock('maplibre-gl', () => import('../../tests/fixtures/maplibre'))
vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/share', () => ({ shareText: vi.fn() }))

let requests: DeviceAnswer[]

beforeEach(() => {
  fakeDarkMode()
  requests = fakeGeolocation().requests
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

/** Answers the last time the app asked where the user is. */
const answerLocation = (action: (request: DeviceAnswer) => void) => act(async () => {
  action(requests[requests.length - 1])
  await Promise.resolve()
})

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
  ['Ideas', 'Todavía no hay ideas. Pulsa el botón + para apuntar un regalo o una web.'],
  ['Ajustes', /Tus sitios, tus ideas, sus fotos y tus viajes solo están en este dispositivo/],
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
  await press(/^Escribirlo a mano/)
  expect(heading()).toHaveTextContent('Añadir sitio')
  expect(button('Guardar')).toBeDisabled()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Borrar sitio' })).not.toBeInTheDocument()
  expect(screen.getAllByRole('button', { pressed: true })).toEqual([button('Pendiente')])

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
  await press(/^Escribirlo a mano/)

  await userEvent.type(field('Nombre'), 'Senda del Hayedo')
  await press('Ver todas')
  await press('Ruta')
  await press('Añadir ubicación')
  await userEvent.clear(field('Nombre o Plus Code'))
  await userEvent.type(field('Nombre o Plus Code'), '40.41, -3.70{Enter}')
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

  expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Ver en Google Maps'])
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
  expect(within(screen.getByRole('region', { name: 'Ubicación' })).getByText('40.41, -3.7')).toBeInTheDocument()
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
  await press(/^Escribirlo a mano/)
  await userEvent.type(field('Nombre'), 'Bar')

  await press('Atrás')
  await press('Cancelar')

  expect(heading()).toHaveTextContent('Ajustes')
  expect(await db.places.count()).toBe(0)
})

test('returns to the places after adding from another tab', async () => {
  await openWith()
  await press('Ajustes')
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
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
  await press(/^Escribirlo a mano/)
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
  await press(/^Escribirlo a mano/)
  expect(screen.queryByRole('button', { name: 'Actualizar' })).not.toBeInTheDocument()
  await press('Atrás')
  await press('Cancelar')

  await press(/Bar/)
  expect(button('Actualizar')).toBeInTheDocument()
  await press('Editar')
  expect(screen.queryByRole('button', { name: 'Actualizar' })).not.toBeInTheDocument()
})

test('suggests the tags of other places', async () => {
  await openWith({ name: 'Bar', tags: ['tranquilo'] })
  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await press('Más detalles')

  await userEvent.click(within(screen.getByRole('group', { name: 'Etiquetas que ya usas' })).getByRole('button', { name: 'tranquilo' }))

  expect(button('Quitar etiqueta tranquilo')).toBeInTheDocument()
})

const NEARBY = [
  { name: 'Árbol sin ubicación' },
  { name: 'Bar lejano', location: { lat: 40.5, lng: -3.7 }, visited: true },
  { name: 'Cafetería', categoryId: 'cafe', location: { lat: 40.41, lng: -3.7 }, price: 1 as const },
]

test('puts the nearest first once it knows where the user is', async () => {
  await openWith(...NEARBY)
  expect(heading()).toHaveTextContent('Sitios')
  expect(screen.getByText('Buscando tu ubicación...')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument()
  expect(rows()).toEqual([
    'Árbol sin ubicaciónOtrosPendiente', 'Bar lejanoOtrosVisitado', 'CafeteríaCafé · €Pendiente',
  ])

  await answerLocation((request) => { request.succeed(40.413, -3.7) })

  expect(heading()).toHaveTextContent('Cerca de ti')
  expect(screen.queryByText('Buscando tu ubicación...')).not.toBeInTheDocument()
  expect(rows()).toEqual([
    'CafeteríaCafé · €330 mPendiente', 'Bar lejanoOtros9,7 kmVisitado', 'Árbol sin ubicaciónOtrosPendiente',
  ])
})

test('updates the distances when the user returns to the app', async () => {
  await openWith(...NEARBY)
  await answerLocation((request) => { request.succeed(40.41, -3.7) })

  act(() => { changeVisibility('visible') })
  await answerLocation((request) => { request.succeed(40.5, -3.7) })

  expect(rows()[0]).toBe('Bar lejanoOtros0 mVisitado')
})

test.each([
  ['denied', 'Sin permiso de ubicación, la lista va por nombre. Revísalo en Ajustes > Privacidad y seguridad > Localización.'],
  ['timeout', 'No se encuentra tu ubicación. La lista va por nombre.'],
] as const)('explains why the list goes by name (%s) and lets try again', async (reason, text) => {
  await openWith(...NEARBY)
  await answerLocation((request) => { request.fail(reason) })
  expect(screen.getByText(text)).toBeInTheDocument()
  expect(heading()).toHaveTextContent('Sitios')
  expect(rows()[0]).toContain('Árbol')

  await press('Reintentar')
  expect(screen.getByText('Buscando tu ubicación...')).toBeInTheDocument()
  await answerLocation((request) => { request.succeed(40.41, -3.7) })

  expect(heading()).toHaveTextContent('Cerca de ti')
})

test('does not talk about the order or the search while there are no places', async () => {
  await openWith()
  await answerLocation((request) => { request.fail('denied') })

  expect(screen.queryByText(/Sin permiso/)).not.toBeInTheDocument()
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  expect(button('Sorpréndeme')).toBeDisabled()
})

test('searches while writing, keeps the search after opening a place and shows all when it is cleared', async () => {
  await openWith(...NEARBY)
  const search = () => screen.getByRole('searchbox', { name: 'Buscar en tus sitios' })

  await userEvent.type(search(), 'CAFE')
  expect(rows()).toEqual(['CafeteríaCafé · €Pendiente'])

  await press(/Cafetería/)
  await press('Sitios')
  expect(search()).toHaveValue('CAFE')
  expect(rows()).toHaveLength(1)

  await userEvent.type(search(), 'x{Enter}')
  expect(screen.getByText('Ningún sitio coincide con la búsqueda.')).toBeInTheDocument()
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  expect(button('Sorpréndeme')).toBeDisabled()
  expect(search()).not.toHaveFocus()

  await userEvent.clear(search())
  expect(rows()).toHaveLength(3)
  expect(screen.queryByText(/Ningún sitio/)).not.toBeInTheDocument()
})

test('a new place clears the search that would hide it, but an edited one does not', async () => {
  await openWith(...NEARBY)
  await userEvent.type(screen.getByRole('searchbox'), 'cafeteria')
  await press(/Cafetería/)
  await press('Editar')
  await press('Guardar')
  await screen.findByRole('heading', { level: 1, name: 'Cafetería' })
  await press('Sitios')
  expect(rows()).toHaveLength(1)

  await press('Añadir sitio')
  await press(/^Escribirlo a mano/)
  await userEvent.type(field('Nombre'), 'Museo')
  await press('Guardar')
  await screen.findByRole('heading', { level: 1, name: 'Museo' })
  await press('Sitios')

  expect(screen.getByRole('searchbox')).toHaveValue('')
  expect(rows()).toHaveLength(4)
})

test('surprises with one of the places found, visited ones included', async () => {
  await openWith(...NEARBY, { name: 'Bar cercano' })
  await userEvent.type(screen.getByRole('searchbox'), 'bar')
  const random = vi.spyOn(Math, 'random')

  random.mockReturnValue(0)
  await press('Sorpréndeme')
  expect(heading()).toHaveTextContent('Bar cercano')
  await press('Sitios')

  random.mockReturnValue(0.99)
  await press('Sorpréndeme')
  expect(heading()).toHaveTextContent('Bar lejano')
  expect(button('Visitado')).toHaveAttribute('aria-pressed', 'true')
})

test('shows how far a place is and opens Google Maps with its route or its page', async () => {
  await openWith(...NEARBY)
  await press(/Cafetería/)
  expect(screen.getByText('Café')).toHaveClass('subtitle')

  await answerLocation((request) => { request.succeed(40.413, -3.7) })

  expect(screen.getByText('Café · a 330 m')).toBeInTheDocument()
  const links = screen.getAllByRole('link')
  expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
    ['Cómo llegar', 'https://www.google.com/maps/dir/?api=1&destination=40.41%2C+-3.7'],
    ['Ver en Google Maps', 'https://www.google.com/maps/search/?api=1&query=Cafeter%C3%ADa'],
  ])
  for (const link of links) expect(link).toHaveAttribute('target', '_blank')
})

test('a place without a location offers its page, but no route or distance', async () => {
  await openWith(...NEARBY)
  await answerLocation((request) => { request.succeed(40.413, -3.7) })

  await press(/Árbol/)

  expect(screen.getByText('Otros · sin ubicación')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Cómo llegar' })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Ver en Google Maps' })).toBeInTheDocument()
})

test('shares the name, the zone and the exact point of a place, but nothing that the user thinks of it', async () => {
  vi.mocked(shareText).mockReset().mockResolvedValue('shared')
  await openWith({
    name: 'Café Alfil', location: { lat: 40.41, lng: -3.7, label: 'Calle Inventada, 3' },
    notes: 'Mejor sin Luis', rating: 2, tags: ['ajedrez'], visited: true,
  })
  await press(/Café Alfil/)
  await press('Compartir')

  expect(vi.mocked(shareText).mock.calls).toEqual([
    ['Café Alfil\nCalle Inventada, 3\nhttps://www.google.com/maps/search/?api=1&query=40.41%2C+-3.7'],
  ])
  expect(screen.queryByText(/^Copiado/)).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('says when what is shared was only copied, and when it fails', async () => {
  vi.mocked(shareText).mockReset().mockResolvedValueOnce('copied')
  await openWith({ name: 'Café Alfil' })
  await press(/Café Alfil/)
  await press('Compartir')
  expect(shareText).toHaveBeenCalledWith('Café Alfil\nhttps://www.google.com/maps/search/?api=1&query=Caf%C3%A9+Alfil')
  expect(screen.getByText('Copiado. Ya puedes pegarlo donde quieras.')).toHaveRole('status')

  vi.mocked(shareText).mockRejectedValueOnce(new Error('Not allowed'))
  await press('Compartir')
  expect(screen.getByRole('alert')).toHaveTextContent('No se ha podido compartir. Inténtalo de nuevo.')
  expect(screen.queryByText(/^Copiado/)).not.toBeInTheDocument()

  vi.mocked(shareText).mockResolvedValueOnce('cancelled')
  await press('Compartir')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText(/^Copiado/)).not.toBeInTheDocument()
})

test('a place with several locations shares the nearest one, as the button to go there', async () => {
  vi.mocked(shareText).mockReset().mockResolvedValue('shared')
  await openWith({
    name: 'Café Luna', location: { lat: 40.5, lng: -3.7, label: 'Norte' }, moreLocations: [{ lat: 40.41, lng: -3.7, label: 'Sur' }],
  })
  await answerLocation((request) => { request.succeed(40.413, -3.7) })
  await press(/Café Luna/)
  await press('Compartir')

  expect(vi.mocked(shareText).mock.calls[0][0]).toMatch(/^Café Luna\nSur\n.*query=40\.41%2C/)
})
