import { act, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { fakeGeolocation, type DeviceAnswer } from '../../tests/fixtures/geolocation'
import { maps, resetMaps } from '../../tests/fixtures/maplibre'
import { samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import { useAppUpdate } from '../platform/appUpdate'
import { findPlaces } from '../platform/geocoder'
import { reducePhoto } from '../platform/images'
import { App } from './App'

vi.mock('maplibre-gl', () => import('../../tests/fixtures/maplibre'))
vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/geocoder', () => ({ findPlaces: vi.fn() }))
vi.mock('../platform/images', async (original) => ({ ...await original<object>(), reducePhoto: vi.fn() }))

let requests: DeviceAnswer[]

beforeEach(() => {
  resetMaps()
  fakeDarkMode()
  requests = fakeGeolocation().requests
  vi.mocked(useAppUpdate).mockReturnValue({ available: false, apply: vi.fn() })
  vi.mocked(findPlaces).mockReset()
  vi.mocked(reducePhoto).mockReset()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await db.delete()
  await db.open()
})

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const noButton = (name: string | RegExp) => screen.queryByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const field = (label: string) => screen.getByLabelText(label)
const write = async (label: string, text: string) => {
  await userEvent.clear(field(label))
  await userEvent.type(field(label), text)
}
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const rows = () => screen.queryAllByRole('listitem').map((row) => row.textContent)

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

/** Opens the form of a new place with this name. */
async function openForm(name: string, ...places: Parameters<typeof samplePlace>[0][]) {
  await openWith(...places)
  await press('Añadir sitio')
  if (name) await write('Nombre', name)
}

const SOL = { lat: 40.41, lng: -3.7, label: 'Sol' }
const SUR = { lat: 40.3, lng: -3.7 }
const NORTE = { lat: 40.5, lng: -3.7, label: 'Norte' }
const LUNA = { id: 'luna', name: 'Café Luna', categoryId: 'cafe', location: SOL, moreLocations: [SUR, NORTE] }

describe('writing the locations of a place', () => {
  test('adds several, each with its zone, and saves them in their order', async () => {
    await openForm('Café Luna')
    expect(noButton('Añadir otra ubicación')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Zona o dirección')).not.toBeInTheDocument()

    await write('Ubicación', '40.41, -3.7')
    await write('Zona o dirección', ' Sol ')
    await press('Añadir otra ubicación')

    // The first one is closed and the second one starts empty.
    expect(rows()).toEqual(['Sol 40.41, -3.7Quitar'])
    expect(field('Ubicación 2')).toHaveValue('')
    expect(noButton('Añadir otra ubicación')).not.toBeInTheDocument()
    await write('Ubicación 2', '40.3, -3.7')
    await press('Añadir otra ubicación')
    expect(rows()).toEqual(['Sol 40.41, -3.7Quitar', '40.3, -3.7 Quitar'])
    expect(field('Ubicación 3')).toHaveValue('')

    // The third one is left empty, and it is not saved.
    await press('Guardar')
    await heading('Café Luna')
    expect(await db.places.toArray()).toMatchObject([
      { name: 'Café Luna', location: { lat: 40.41, lng: -3.7, label: 'Sol' }, moreLocations: [{ lat: 40.3, lng: -3.7 }] },
    ])
  })

  test('changes one of them, which keeps its position', async () => {
    await openWith(LUNA)
    await press(/Café Luna/)
    await press('Editar')
    expect(rows()).toEqual(['Sol 40.41, -3.7Quitar', '40.3, -3.7 Quitar', 'Norte 40.5, -3.7Quitar'])
    expect(screen.queryByLabelText(/^Ubicación/)).not.toBeInTheDocument()

    await press('Cambiar 40.3, -3.7')
    expect(rows()).toEqual(['Sol 40.41, -3.7Quitar', 'Norte 40.5, -3.7Quitar'])
    expect(field('Ubicación 2')).toHaveValue('40.3, -3.7')
    expect(field('Zona o dirección')).toHaveValue('')
    await write('Zona o dirección', 'Sur')

    // Opening another one closes it with what was written.
    await press('Cambiar Sol 40.41, -3.7')
    expect(rows()).toEqual(['Sur 40.3, -3.7Quitar', 'Norte 40.5, -3.7Quitar'])
    expect(field('Ubicación 1')).toHaveValue('40.41, -3.7')
    expect(field('Zona o dirección')).toHaveValue('Sol')

    await press('Guardar')
    await heading('Café Luna')
    expect(await db.places.get('luna')).toMatchObject({ location: SOL, moreLocations: [{ ...SUR, label: 'Sur' }, NORTE] })
  })

  test('removes them one by one until there is none', async () => {
    await openWith(LUNA)
    await press(/Café Luna/)
    await press('Editar')

    await press('Quitar Sol')
    expect(rows()).toEqual(['40.3, -3.7 Quitar', 'Norte 40.5, -3.7Quitar'])

    // The only one left is written as always.
    await press('Quitar Norte')
    expect(rows()).toEqual([])
    expect(field('Ubicación')).toHaveValue('40.3, -3.7')

    await press('Añadir otra ubicación')
    await write('Ubicación 2', 'algo')
    await press('Quitar la ubicación 2')
    expect(field('Ubicación')).toHaveValue('40.3, -3.7')
    expect(field('Ubicación')).toBeValid()

    await userEvent.clear(field('Ubicación'))
    await press('Guardar')
    await heading('Café Luna')
    const saved = await db.places.get('luna')
    expect(saved).not.toHaveProperty('location')
    expect(saved).not.toHaveProperty('moreLocations')
  })

  test.each([
    ['Madrid', /No reconozco estas coordenadas/],
    ['40.410000, -3.70', 'Esta ubicación ya está añadida.'],
  ])('explains why "%s" cannot be added, keeping it', async (text, reason) => {
    await openForm('Café Luna')
    await write('Ubicación', '40.41, -3.7')
    await press('Añadir otra ubicación')
    await write('Ubicación 2', text)

    for (const action of ['Añadir otra ubicación', 'Cambiar 40.41, -3.7', 'Guardar']) {
      await press(action)
      expect(screen.getByText(reason)).toBeInTheDocument()
      expect(field('Ubicación 2')).toBeInvalid()
      expect(field('Ubicación 2')).toHaveValue(text)
    }
    expect(await db.places.count()).toBe(0)

    await write('Ubicación 2', '40.3, -3.7')
    await press('Añadir otra ubicación')
    expect(screen.queryByText(reason)).not.toBeInTheDocument()
    expect(rows()).toHaveLength(2)
  })

  test('waits for the current position before changing to another location', async () => {
    await openForm('Café Luna')
    await write('Ubicación', '40.41, -3.7')
    await press('Añadir otra ubicación')

    await press('Usar mi ubicación actual')
    for (const name of ['Cambiar 40.41, -3.7', 'Quitar 40.41, -3.7', 'Quitar la ubicación 2']) {
      expect(button(name)).toBeDisabled()
    }
    await answerLocation((request) => { request.succeed(40.3, -3.7, 23) })

    expect(field('Ubicación 2')).toHaveValue('40.3, -3.7')
    expect(screen.getByText('Ubicación actual, con un margen de unos 20 m.')).toBeInTheDocument()

    // Where it came from is only said of that location.
    await press('Añadir otra ubicación')
    expect(field('Ubicación 3')).toHaveValue('')
    expect(screen.queryByText(/Ubicación actual, con/)).not.toBeInTheDocument()
  })

  test('the search by name fills in the open one, with its address as the zone', async () => {
    vi.mocked(findPlaces).mockResolvedValue({
      places: [{ name: 'Café Luna Sur', address: 'Calle Inventada 3, Madrid', location: { lat: 40.3, lng: -3.7 } }],
    })
    await openForm('Café Luna')
    await write('Ubicación', '40.41, -3.7')
    await write('Zona o dirección', 'Sol')
    await press('Añadir otra ubicación')

    await press('Buscar por nombre')
    await press('Buscar')
    await userEvent.click(await screen.findByRole('button', { name: /Café Luna Sur/ }))

    expect(field('Nombre')).toHaveValue('Café Luna')
    expect(rows()).toEqual(['Sol 40.41, -3.7Quitar'])
    expect(field('Ubicación 2')).toHaveValue('40.3, -3.7')
    expect(field('Zona o dirección')).toHaveValue('Calle Inventada 3, Madrid')
  })
})

describe('a place with several locations', () => {
  const links = () => screen.getAllByRole('link', { name: /^Cómo llegar a / })
    .map((link) => [link.getAttribute('aria-label'), link.textContent.trim()])

  test('is only once in the list, with the distance to the nearest one', async () => {
    await openWith(LUNA, { name: 'Bar Torre', categoryId: 'bar', location: { lat: 40.42, lng: -3.7 } })
    await answerLocation((request) => { request.succeed(40.303, -3.7) })
    expect(rows()).toEqual(['Café LunaCafé · 3 ubicaciones330 mPendiente', 'Bar TorreBar13 kmPendiente'])
  })

  test('shows the way to the nearest one, and to any of them', async () => {
    await openWith(LUNA)
    await press(/Café Luna/)
    // Without a position, they are in the order in which they were written.
    expect(links()).toEqual([
      ['Cómo llegar a Sol', 'Sol'], ['Cómo llegar a 40.3, -3.7', '40.3, -3.7'], ['Cómo llegar a Norte', 'Norte'],
    ])

    await answerLocation((request) => { request.succeed(40.497, -3.7) })

    expect(screen.getByText('Café · a 330 m')).toBeInTheDocument()
    expect(links()).toEqual([
      ['Cómo llegar a Norte 330 m', 'Norte 330 m'],
      ['Cómo llegar a Sol 9,7 km', 'Sol 9,7 km'],
      ['Cómo llegar a 40.3, -3.7 22 km', '40.3, -3.7 22 km'],
    ])
    const url = 'https://www.google.com/maps/dir/?api=1&destination=40.5%2C+-3.7'
    expect(screen.getByRole('link', { name: 'Cómo llegar' })).toHaveAttribute('href', url)
    expect(screen.getByRole('link', { name: 'Cómo llegar a Norte 330 m' })).toHaveAttribute('href', url)
  })

  test('with only one, its zone is one more detail', async () => {
    await openWith({ ...LUNA, moreLocations: undefined })
    await press(/Café Luna/)
    expect(screen.queryByRole('heading', { name: 'Ubicaciones' })).not.toBeInTheDocument()
    expect(screen.getByText('Zona o dirección').nextSibling).toHaveTextContent('Sol')
  })

  /** Opens the map, and waits until it is ready. */
  const openMap = async () => {
    await press('Mapa')
    await waitFor(() => { expect(maps.created[0].styles).toHaveLength(1) })
    await act(() => Promise.resolve())
  }

  test('has a circle in each one, and its card is about that one', async () => {
    await openWith(LUNA)
    await answerLocation((request) => { request.succeed(40.413, -3.7) })
    await openMap()
    act(() => { maps.created[0].drag({ center: { lat: 40.4, lng: -3.7 }, zoom: 11 }) })

    await press('Café Luna, Norte, Café, pendiente')
    expect(button('Café Luna, Norte, Café, pendiente')).toHaveAttribute('aria-pressed', 'true')
    expect(button('Café Luna, Sol, Café, pendiente')).toHaveAttribute('aria-pressed', 'false')
    expect(rows()).toEqual(['Café LunaNorteCafé9,7 kmPendiente'])

    await press('Café Luna, 40.3, -3.7, Café, pendiente')
    expect(rows()).toEqual(['Café Luna40.3, -3.7Café13 kmPendiente'])

    await userEvent.click(within(screen.getByRole('listitem')).getByRole('button'))
    await heading('Café Luna')
    expect(links()).toHaveLength(3)
  })

  test('is only once in the card when its circles cannot come apart', async () => {
    const close = { ...LUNA, moreLocations: [{ lat: 40.410001, lng: -3.7, label: 'Puerta de atrás' }] }
    await openWith(close, { name: 'Bar Torre', categoryId: 'bar', location: { lat: 40.41, lng: -3.7 } })
    await openMap()

    await press('3 ubicaciones juntas')
    expect(rows()).toEqual(['Bar TorreBarPendiente', 'Café LunaSolCaféPendiente'])
  })
})

describe('the warning about similar places', () => {
  const warning = () => within(screen.getByRole('main')).getByRole('status')
  const similar = () => [...document.querySelectorAll('.similar li')].map((row) => row.textContent)
  const JOIN = 'Añadir esta ubicación a «Café Luna»'

  test('appears, changes and disappears while writing, and never prevents saving', async () => {
    await openForm('', LUNA, { name: 'Luna Nueva', location: { lat: 40.4101, lng: -3.7 } })
    expect(warning()).toBeEmptyDOMElement()

    await write('Nombre', 'cafe luna')
    expect(warning()).toHaveTextContent('Ya tienes un sitio parecido')
    expect(similar()).toEqual(['Café LunaCafé · 3 ubicacionesPendiente'])
    // There is nothing to add to it yet.
    expect(noButton(/^Añadir esta/)).not.toBeInTheDocument()

    await write('Nombre', 'Luna')
    expect(warning()).toBeEmptyDOMElement()
    expect(similar()).toEqual([])

    // With a location, the similar names are also compared.
    await write('Ubicación', '40.4101, -3.7')
    expect(warning()).toHaveTextContent('Ya tienes sitios parecidos')
    expect(similar()).toEqual(['Luna NuevaOtrosa 0 mPendiente', 'Café LunaCafé · 3 ubicacionesa 10 mPendiente'])
    expect(noButton(/^Añadir esta/)).not.toBeInTheDocument()

    await press('Guardar')
    await heading('Luna')
    expect(await db.places.count()).toBe(3)
  })

  test('does not appear when editing', async () => {
    await openWith(LUNA, { ...LUNA, id: 'other' })
    await userEvent.click(screen.getAllByRole('button', { name: /Café Luna/ })[0])
    await press('Editar')
    expect(warning()).toBeEmptyDOMElement()
    expect(similar()).toEqual([])
  })

  test('opens the saved place, asking only if something else was written', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await openForm('Café Luna', LUNA)
    await press('Bar')
    await press(/^Café Luna/)
    expect(confirm).toHaveBeenCalledWith('¿Abrir «Café Luna»? Se perderá lo que has escrito.')
    expect(field('Nombre')).toHaveValue('Café Luna')

    await press('Bar')
    await press(/^Café Luna/)
    expect(confirm).toHaveBeenCalledOnce()
    await heading('Café Luna')
    expect(button('Editar')).toBeInTheDocument()
    expect(await db.places.count()).toBe(1)
  })

  test('adds the location to the saved place, which keeps the rest', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    const saved = { ...LUNA, moreLocations: undefined, notes: 'Prestan juegos', rating: 4 as const, visited: true }
    await openForm('Café Luna', saved)
    await write('Ubicación', '40.5, -3.7')
    await write('Zona o dirección', 'Norte')

    await press(JOIN)

    await heading('Café Luna')
    expect(confirm).not.toHaveBeenCalled()
    expect(await db.places.toArray()).toMatchObject([
      { id: 'luna', location: SOL, moreLocations: [NORTE], notes: 'Prestan juegos', rating: 4, visited: true },
    ])
  })

  test('adds several at the same time', async () => {
    await openForm('Café Luna', { ...LUNA, moreLocations: undefined })
    await write('Ubicación', '40.5, -3.7')
    await press('Añadir otra ubicación')
    await write('Ubicación 2', '40.3, -3.7')

    await press('Añadir estas ubicaciones a «Café Luna»')

    await heading('Café Luna')
    expect(await db.places.get('luna')).toMatchObject({ moreLocations: [{ lat: 40.5, lng: -3.7 }, SUR] })
  })

  test('says what would be lost before adding the location', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    await openForm('Café Luna', { ...LUNA, moreLocations: undefined })
    await write('Ubicación', '40.5, -3.7')
    await press('Más detalles')
    await userEvent.type(field('Etiquetas'), 'ajedrez')

    await press(JOIN)
    expect(confirm).toHaveBeenCalledWith(
      'A «Café Luna» solo se añadirá la ubicación. El resto de lo que has escrito se perderá.',
    )
    expect((await db.places.get('luna'))?.moreLocations).toBeUndefined()
    expect(field('Etiquetas')).toHaveValue('ajedrez')

    await press(JOIN)
    await heading('Café Luna')
    expect(await db.places.get('luna')).toMatchObject({ tags: [], moreLocations: [{ lat: 40.5, lng: -3.7 }] })
  })

  test('also asks when a photo is still being prepared', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    vi.mocked(reducePhoto).mockReturnValue(new Promise(() => { /* Never ready. */ }))
    await openForm('Café Luna', LUNA)
    await userEvent.upload(field('Archivo de la foto'), new File(['x'], 'foto.png', { type: 'image/png' }))
    await press(/^Café Luna/)
    expect(confirm).toHaveBeenCalledOnce()
  })

  test('keeps what was written when the location cannot be added', async () => {
    await openForm('Café Luna', { ...LUNA, moreLocations: undefined })
    await write('Ubicación', '40.5, -3.7')
    vi.spyOn(db.places, 'update').mockRejectedValue(new Error('Full'))
    vi.spyOn(db.places, 'put').mockRejectedValue(new Error('Full'))

    await press(JOIN)

    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar. Inténtalo de nuevo.')
    expect(field('Ubicación')).toHaveValue('40.5, -3.7')
    expect(button(JOIN)).toBeEnabled()
  })

  test('does not add a location while looking for the current one', async () => {
    await openForm('Café Luna', LUNA)
    await write('Ubicación', '41, -3.7')
    await press('Usar mi ubicación actual')
    expect(button(JOIN)).toBeDisabled()
  })
})
