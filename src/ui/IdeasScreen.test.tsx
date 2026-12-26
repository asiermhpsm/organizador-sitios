import { act, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeGeolocation, type DeviceAnswer } from '../../tests/fixtures/geolocation'
import { FULL_IDEA, sampleIdea } from '../../tests/fixtures/ideas'
import { samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import type { Idea } from '../domain/idea'
import { useAppUpdate } from '../platform/appUpdate'
import { findPlaces } from '../platform/geocoder'
import { App } from './App'

vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/geocoder', () => ({ findPlaces: vi.fn() }))

let requests: DeviceAnswer[]

beforeEach(() => {
  requests = fakeGeolocation().requests
  vi.mocked(useAppUpdate).mockReturnValue({ available: true, apply: vi.fn() })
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
const rows = () => screen.queryAllByRole('listitem').map((row) => row.textContent)
const links = () => screen.queryAllByRole('link').map((link) => [link.textContent, link.getAttribute('href'), link.className])

/** Answers where the user is. */
const locate = (lat: number, lng: number) => act(async () => {
  requests[requests.length - 1].succeed(lat, lng)
  await Promise.resolve()
})

/** Opens the tab of the ideas with these ones saved. The first ones are the latest. */
async function openIdeas(...ideas: Partial<Idea>[]) {
  await db.ideas.bulkAdd(ideas.map((idea, i) => sampleIdea({ createdAt: 100 - i, ...idea })))
  render(<App />)
  await screen.findByRole('heading', { level: 1, name: 'Sitios' })
  await press('Ideas')
}

const SHOP = { lat: 40.41, lng: -3.7 }

test('explains how to start when there are no ideas', async () => {
  await openIdeas()

  expect(screen.getByText('Todavía no hay ideas. Pulsa el botón + para apuntar un regalo o una web.')).toBeInTheDocument()
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Filtros' })).not.toBeInTheDocument()
})

test('lists the latest first and the bought ones at the end, with what is known about each one', async () => {
  await openIdeas(
    { name: 'Taza', bought: true, recipients: ['Elena'] },
    { name: 'Libro', recipients: ['Marta', 'Luis'], occasions: ['Cumpleaños', 'Navidad'], price: 24.5, location: SHOP },
    { name: 'Web de barajas' },
  )

  expect(rows()).toEqual(['LibroPara Marta, Luis · Cumpleaños, Navidad24,50 €', 'Web de barajas', 'TazaPara Elena'])
  expect(screen.getByRole('heading', { name: 'Compradas' })).toBeInTheDocument()

  await locate(40.413, -3.7)
  expect(rows()[0]).toBe('LibroPara Marta, Luis · Cumpleaños, Navidad24,50 €330 m')
})

test('adds an idea with only its name', async () => {
  await openIdeas()

  await press('Añadir idea')
  expect(heading()).toHaveTextContent('Nueva idea')
  expect(button('Guardar')).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Borrar idea' })).not.toBeInTheDocument()
  // The new version would lose what is being written.
  expect(screen.queryByRole('button', { name: 'Actualizar' })).not.toBeInTheDocument()
  await userEvent.type(field('Nombre'), 'Dado')
  await press('Guardar')

  expect(await screen.findByRole('heading', { level: 1, name: 'Dado' })).toBeInTheDocument()
  expect(screen.getByText('Idea')).toHaveClass('subtitle')
  expect(button('Por comprar')).toHaveAttribute('aria-pressed', 'true')
  expect(links()).toEqual([])
  expect(screen.queryByRole('term')).not.toBeInTheDocument()
  expect(screen.queryByText('Notas')).not.toBeInTheDocument()

  await press('Ideas')
  expect(rows()).toEqual(['Dado'])
  expect(await db.places.count()).toBe(0)
})

test('cancelling a new idea returns to the list without saving', async () => {
  await openIdeas()
  await press('Añadir idea')
  await userEvent.type(field('Nombre'), 'Dado')

  await press('Cancelar')

  expect(heading()).toHaveTextContent('Ideas')
  expect(await db.ideas.count()).toBe(0)
})

test('the add button adds a place in the other tabs', async () => {
  await openIdeas()

  for (const tab of ['Ajustes', 'Sitios']) {
    await press(tab)
    await press('Añadir sitio')
    await press(/^Escribirlo a mano/)
    expect(heading()).toHaveTextContent('Añadir sitio')
    await press('Atrás')
    await press('Cancelar')
  }
})

test('adds an idea with every field, even the texts not added yet', async () => {
  await openIdeas()
  await press('Añadir idea')

  await userEvent.type(field('Nombre'), 'Libro de aperturas')
  await userEvent.type(field('Para quién'), 'Marta{Enter}')
  await userEvent.type(field('Para quién'), 'Luis')
  await userEvent.type(field('Precio aproximado (€)'), '24,95')
  await userEvent.type(field('Web'), 'libreria.example/aperturas')
  await press('Más detalles')
  await userEvent.type(field('Ocasión'), 'Cumpleaños')
  await userEvent.type(field('Tienda'), 'Librería El Peón')
  await userEvent.type(field('Ubicación'), '40.41, -3.7')
  await press('Comprada')
  await userEvent.type(field('Notas'), 'Tapa dura{Enter}Con dedicatoria')
  await press('Guardar')
  await screen.findByRole('heading', { level: 1, name: 'Libro de aperturas' })

  const [saved] = await db.ideas.toArray()
  expect(saved).toStrictEqual({
    ...FULL_IDEA, id: saved.id, createdAt: saved.createdAt, updatedAt: saved.createdAt,
  })
})

test('adds and removes people and occasions, and suggests the ones already used', async () => {
  await openIdeas({ recipients: ['Marta', 'Luis'], occasions: ['Navidad'] }, { recipients: ['Marta'] })
  await press('Añadir idea')
  await userEvent.type(field('Nombre'), 'Dado')
  expect(within(screen.getByRole('group', { name: 'Personas que ya usas' })).getAllByRole('button')
    .map((one) => one.textContent)).toEqual(['Marta', 'Luis'])

  await press('Marta')
  await userEvent.type(field('Para quién'), 'Ana')
  await press('Añadir persona')
  await press('Quitar persona Marta')
  // A known one keeps its spelling.
  await userEvent.type(field('Para quién'), 'LUIS')
  await press('Añadir persona')
  await press('Más detalles')
  await press('Navidad')
  await userEvent.type(field('Ocasión'), 'Boda')
  await press('Añadir ocasión')
  await press('Quitar ocasión Navidad')
  await press('Guardar')
  await screen.findByRole('heading', { level: 1, name: 'Dado' })

  expect(await db.ideas.toArray()).toContainEqual(
    expect.objectContaining({ name: 'Dado', recipients: ['Ana', 'Luis'], occasions: ['Boda'] }),
  )
})

test('explains a wrong field, takes the user to it and saves once it is fixed', async () => {
  await openIdeas()
  await press('Añadir idea')
  await userEvent.type(field('Nombre'), 'Libro')
  await press('Más detalles')
  await userEvent.type(field('Ubicación'), 'Madrid')
  await press('Menos detalles')

  await press('Guardar')
  expect(field('Ubicación')).toHaveFocus()
  expect(field('Ubicación')).toHaveAccessibleDescription(/No reconozco estas coordenadas/)
  await userEvent.clear(field('Ubicación'))
  await userEvent.type(field('Precio aproximado (€)'), 'barato')
  await userEvent.type(field('Web'), 'una web')
  await press('Guardar')
  expect(field('Precio aproximado (€)')).toHaveFocus()
  expect(field('Web')).toBeInvalid()
  expect(await db.ideas.count()).toBe(0)

  await userEvent.clear(field('Precio aproximado (€)'))
  await userEvent.clear(field('Web'))
  await press('Guardar')
  expect(await screen.findByRole('heading', { level: 1, name: 'Libro' })).toBeInTheDocument()
})

test('finds the shop by its name, and fills it in only when it is empty', async () => {
  vi.mocked(findPlaces).mockResolvedValue({
    places: [{ name: 'El Peón', address: 'Calle Inventada 3, Madrid', location: SHOP }],
  })
  await openIdeas()
  await press('Añadir idea')
  await userEvent.type(field('Nombre'), 'Libro')
  await press('Más detalles')

  await press('Buscar por nombre')
  expect(field('Nombre o dirección')).toHaveValue('')
  await userEvent.type(field('Nombre o dirección'), 'peon{Enter}')
  await userEvent.click(await screen.findByRole('button', { name: /El Peón/ }))
  expect(field('Tienda')).toHaveValue('El Peón')
  expect(field('Ubicación')).toHaveValue('40.41, -3.7')
  expect(field('Nombre')).toHaveValue('Libro')
  expect(screen.getByText('Elegido: El Peón, Calle Inventada 3, Madrid')).toBeInTheDocument()

  await userEvent.type(field('Tienda'), ' Negro')
  await press('Buscar por nombre')
  expect(field('Nombre o dirección')).toHaveValue('El Peón Negro')
  await press('Buscar')
  await userEvent.click(await screen.findByRole('button', { name: /El Peón/ }))
  expect(field('Tienda')).toHaveValue('El Peón Negro')
})

test('without connection says that the idea can be saved anyway', async () => {
  vi.mocked(findPlaces).mockResolvedValue({ problem: 'offline' })
  await openIdeas()
  await press('Añadir idea')
  await userEvent.type(field('Nombre'), 'Libro')
  await press('Más detalles')
  await press('Buscar por nombre')
  await userEvent.type(field('Nombre o dirección'), 'peon{Enter}')

  expect(await screen.findByText(
    'Para buscar hace falta conexión. Puedes guardar la idea sin ubicación y añadirla más tarde.',
  )).toBeInTheDocument()
  await press('Cancelar')
  expect(field('Nombre')).toHaveValue('Libro')
})

test('fills in the current position', async () => {
  await openIdeas()
  await press('Añadir idea')
  await userEvent.type(field('Nombre'), 'Libro')
  await press('Más detalles')

  await press('Usar mi ubicación actual')
  expect(button('Guardar')).toBeDisabled()
  await locate(40.41, -3.7)

  expect(field('Ubicación')).toHaveValue('40.41, -3.7')
  expect(button('Guardar')).toBeEnabled()
})

test('shows everything known about an idea', async () => {
  await openIdeas(FULL_IDEA)
  await locate(40.413, -3.7)

  await press(/Libro de aperturas/)

  expect(screen.getByText('Idea · a 330 m')).toBeInTheDocument()
  expect(links()).toEqual([
    ['Cómo llegar', 'https://www.google.com/maps/dir/?api=1&destination=40.41%2C+-3.7', 'primary'],
    ['Ver en Google Maps', 'https://www.google.com/maps/search/?api=1&query=Librer%C3%ADa+El+Pe%C3%B3n', 'secondary'],
    ['Web', 'https://libreria.example/aperturas', 'secondary'],
  ])
  expect(screen.getAllByRole('term').map((term) => `${term.textContent}: ${String(term.nextSibling?.textContent)}`))
    .toEqual(['Para quién: Marta, Luis', 'Ocasión: Cumpleaños', 'Precio: 24,95 €', 'Tienda: Librería El Peón'])
  expect(screen.getByText(/Con dedicatoria/)).toBeInTheDocument()
  expect(button('Comprada')).toHaveAttribute('aria-pressed', 'true')
  expect(button('Actualizar')).toBeInTheDocument()
})

test('the website is the main link of an idea without a location', async () => {
  await openIdeas({ name: 'Baraja', website: 'https://barajas.example/' })

  await press('Baraja')

  expect(links()).toEqual([['Web', 'https://barajas.example/', 'primary']])
})

test('marks an idea as bought and back, and warns if it cannot be saved', async () => {
  await openIdeas({ name: 'Dado' })
  await press('Dado')
  vi.spyOn(db.ideas, 'update').mockRejectedValueOnce(new Error('Disk full'))

  await press('Comprada')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar el cambio. Inténtalo de nuevo.')
  expect(button('Por comprar')).toHaveAttribute('aria-pressed', 'true')

  await press('Comprada')
  await waitFor(() => { expect(button('Comprada')).toHaveAttribute('aria-pressed', 'true') })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(await db.ideas.toArray()).toMatchObject([{ bought: true }])

  await press('Por comprar')
  await waitFor(() => { expect(button('Por comprar')).toHaveAttribute('aria-pressed', 'true') })
})

test('edits an idea starting from its data, and cancelling changes nothing', async () => {
  await openIdeas(FULL_IDEA)
  await press(/Libro de aperturas/)

  await press('Editar')
  expect(heading()).toHaveTextContent('Editar idea')
  expect(field('Precio aproximado (€)')).toHaveValue('24,95')
  expect(field('Tienda')).toHaveValue('Librería El Peón')
  await userEvent.type(field('Nombre'), ' nuevo')
  await press('Cancelar')
  expect(heading()).toHaveTextContent(/^Libro de aperturas$/)

  await press('Editar')
  await userEvent.clear(field('Nombre'))
  await userEvent.type(field('Nombre'), 'Manual')
  await userEvent.clear(field('Precio aproximado (€)'))
  await press('Guardar')

  expect(await screen.findByRole('heading', { level: 1, name: 'Manual' })).toBeInTheDocument()
  const [saved] = await db.ideas.toArray()
  expect(saved).toMatchObject({ name: 'Manual', shop: 'Librería El Peón', recipients: ['Marta', 'Luis'] })
  expect(saved).not.toHaveProperty('price')
})

test('deletes an idea only after confirming, and keeps what was written if something fails', async () => {
  await openIdeas({ name: 'Dado' }, { name: 'Taza' })
  await press('Dado')
  await press('Editar')
  await userEvent.type(field('Nombre'), ' azul')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
  vi.spyOn(db.ideas, 'put').mockRejectedValueOnce(new Error('Disk full'))
  vi.spyOn(db.ideas, 'delete').mockRejectedValueOnce(new Error('Disk full'))

  await press('Guardar')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar. Inténtalo de nuevo.')
  await press('Borrar idea')
  expect(confirm).toHaveBeenLastCalledWith('¿Borrar «Dado»? No se puede deshacer.')
  expect(await db.ideas.count()).toBe(2)
  await press('Borrar idea')
  await waitFor(() => {
    expect(screen.getByRole('alert')).toHaveTextContent('No se ha podido borrar. Inténtalo de nuevo.')
  })
  expect(field('Nombre')).toHaveValue('Dado azul')

  await press('Borrar idea')
  expect(await screen.findByRole('heading', { level: 1, name: 'Ideas' })).toBeInTheDocument()
  await waitFor(() => { expect(rows()).toEqual(['Taza']) })
})

test('pressing save twice adds only one idea', async () => {
  await openIdeas()
  await press('Añadir idea')
  await userEvent.type(field('Nombre'), 'Dado')

  await userEvent.dblClick(button('Guardar'))

  await screen.findByRole('heading', { level: 1, name: 'Dado' })
  expect(await db.ideas.count()).toBe(1)
})

test('shows the list if the open idea disappears', async () => {
  await openIdeas({ name: 'Dado' })
  await press('Dado')

  await db.ideas.clear()

  expect(await screen.findByRole('heading', { level: 1, name: 'Ideas' })).toBeInTheDocument()
})

test('warns when the ideas cannot be read', async () => {
  vi.spyOn(db.ideas, 'toArray').mockRejectedValue(new Error('Broken'))
  await openIdeas()

  expect(heading()).toHaveTextContent('Ideas')
  expect(await screen.findByRole('alert'))
    .toHaveTextContent('No se han podido leer tus ideas. Cierra la app y vuelve a abrirla.')
})

const MANY: Partial<Idea>[] = [
  { name: 'Libro', recipients: ['Marta'], occasions: ['Cumpleaños'], price: 25 },
  { name: 'Dado', recipients: ['Luis', 'Marta'], occasions: ['Navidad'], price: 12 },
  { name: 'Reloj', recipients: ['Marta'], price: 200 },
  { name: 'Espadas' },
  { name: 'Taza', recipients: ['Luis'], price: 15, bought: true },
  { name: 'Vela', bought: true },
]

test('searches while writing, keeps the search after opening an idea and Enter hides the keyboard', async () => {
  await openIdeas(...MANY)

  await userEvent.type(screen.getByRole('searchbox'), 'MARTA navidad{Enter}')
  expect(rows()).toEqual(['DadoPara Luis, Marta · Navidad12 €'])
  expect(screen.getByRole('searchbox')).not.toHaveFocus()

  await press(/Dado/)
  await press('Ideas')
  expect(rows()).toHaveLength(1)

  await userEvent.type(screen.getByRole('searchbox'), ' nada')
  expect(screen.getByText('Ninguna idea coincide con la búsqueda.')).toBeInTheDocument()
})

test('filters by person, occasion, price and state, and puts apart the ones without data', async () => {
  await openIdeas(...MANY)
  await press('Filtros')
  expect(button('Ver 6 ideas')).toBeInTheDocument()

  await press('Marta')
  expect(button('Ver 3 ideas y 2 sin dato')).toBeInTheDocument()
  await press('Cerrar')
  expect(rows()).toEqual([
    'LibroPara Marta · Cumpleaños25 €', 'DadoPara Luis, Marta · Navidad12 €', 'RelojPara Marta200 €',
    'Espadas', 'VelaComprada',
  ])
  expect(screen.getByRole('heading', { name: 'Sin dato para este filtro' })).toBeInTheDocument()

  await press('Filtros (1)')
  await press('Hasta 50 €')
  await press('Por comprar')
  await press('Ver 2 ideas y 1 sin dato')
  expect(rows()).toEqual(['LibroPara Marta · Cumpleaños25 €', 'DadoPara Luis, Marta · Navidad12 €', 'Espadas'])
  expect(screen.getByRole('heading', { name: 'Sin dato para estos filtros' })).toBeInTheDocument()

  await press('Filtros (3)')
  await press('Navidad')
  await press('Compradas')
  expect(button('Ver 0 ideas y 1 sin dato')).toBeInTheDocument()
  await press('Limpiar')
  await press('Compradas')
  await press('Todas')
  await press('Ver 6 ideas')
  expect(button('Filtros')).toBeInTheDocument()
  expect(rows()).toHaveLength(6)
})

test('suggests removing a filter when nothing meets them', async () => {
  await openIdeas({ name: 'Reloj', price: 200 })
  await press('Filtros')
  // Without people or occasions there is nothing to choose.
  expect(screen.queryByRole('group', { name: 'Para quién' })).not.toBeInTheDocument()
  expect(screen.queryByRole('group', { name: 'Ocasión' })).not.toBeInTheDocument()
  await press('Hasta 20 €')
  await press('Ver 0 ideas')

  expect(screen.getByText('Ninguna idea coincide. Prueba a quitar algún filtro.')).toBeInTheDocument()
})

test('a new idea clears the search and the filters that would hide it, but an edited one does not', async () => {
  await openIdeas(...MANY)
  await userEvent.type(screen.getByRole('searchbox'), 'libro')
  await press('Filtros')
  await press('Hasta 50 €')
  await press('Cerrar')
  await press(/Libro/)
  await press('Editar')
  await press('Guardar')
  await screen.findByText('Idea')
  await press('Ideas')
  expect(rows()).toHaveLength(1)

  await press('Añadir idea')
  await userEvent.type(field('Nombre'), 'Nueva')
  await press('Guardar')
  await screen.findByRole('heading', { level: 1, name: 'Nueva' })
  await press('Ideas')

  expect(rows()).toHaveLength(7)
  expect(button('Filtros')).toBeInTheDocument()
})

const BAR = { name: 'Bar Torre', categoryId: 'bar', location: { lat: 40.42, lng: -3.7 } }

test('the ideas with a shop go with the places, the nearest first, and stay in grey when they are bought', async () => {
  await db.places.bulkAdd([samplePlace(BAR), samplePlace({ name: 'Museo', visited: true })])
  await openIdeas(
    { name: 'Libro', recipients: ['Marta'], price: 25, location: SHOP },
    { name: 'Taza', bought: true, location: { lat: 40.5, lng: -3.7 } },
    { name: 'Solo web' },
  )
  await press('Sitios')
  await locate(40.413, -3.7)
  expect(rows()).toEqual([
    'LibroIdea · Para Marta · 25 €330 mPor comprar', 'Bar TorreBar780 mPendiente',
    'TazaIdea9,7 kmComprada', 'MuseoOtrosVisitado',
  ])
  expect(screen.getByText('Por comprar')).toHaveClass('pending')
  expect(screen.getByText('Comprada')).not.toHaveClass('pending')

  await press(/Libro/)
  await press('Comprada')
  await waitFor(() => { expect(button('Comprada')).toHaveAttribute('aria-pressed', 'true') })
  await press('Sitios')
  expect(rows()[0]).toBe('LibroIdea · Para Marta · 25 €330 mComprada')
})

test('the search of the places finds them, "pending" leaves the ones to buy and other filters hide them', async () => {
  await db.places.add(samplePlace(BAR))
  await openIdeas(
    { name: 'Libro', location: SHOP }, { name: 'Taza', shop: 'Bazar', bought: true, location: SHOP },
  )
  await press('Sitios')

  await userEvent.type(screen.getByRole('searchbox'), 'ba')
  expect(rows()).toEqual(['Bar TorreBarPendiente', 'TazaIdeaComprada'])
  await userEvent.clear(screen.getByRole('searchbox'))

  await press('Pendientes')
  expect(rows()).toEqual(['Bar TorreBarPendiente', 'LibroIdeaPor comprar'])
  await press('Filtros (1)')
  expect(button('Ver 1 sitio y 1 idea')).toBeInTheDocument()
  await press('€€')
  await press('Ver 0 sitios y 1 sin dato')
  expect(rows()).toEqual(['Bar TorreBarPendiente'])

  await press('Filtros (2)')
  await press('Limpiar')
  expect(button('Ver 1 sitio y 2 ideas')).toBeInTheDocument()
})

test('ideas are shown without places, but surprises only choose places', async () => {
  await openIdeas({ name: 'Libro', location: SHOP })

  await press('Sitios')

  expect(rows()).toEqual(['LibroIdeaPor comprar'])
  expect(screen.queryByText(/Todavía no hay sitios/)).not.toBeInTheDocument()
  expect(button('Sorpréndeme')).toBeDisabled()
})

test('ideas without a shop do not fill the list of places', async () => {
  await openIdeas({ name: 'Solo web' })

  await press('Sitios')

  expect(screen.getByText(/Todavía no hay sitios/)).toBeInTheDocument()
})

test('going back and deleting return to the list from where the idea was opened', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  await openIdeas({ name: 'Libro', location: SHOP })
  await press('Sitios')

  await press(/Libro/)
  await press('Sitios')
  expect(heading()).toHaveTextContent('Sitios')

  await press(/Libro/)
  await press('Editar')
  await press('Borrar idea')
  expect(await screen.findByRole('heading', { level: 1, name: 'Sitios' })).toBeInTheDocument()
  expect(await screen.findByText(/Todavía no hay sitios/)).toBeInTheDocument()
})
