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
const BOX = 'Nombre o Plus Code'
/** What is said of the only location of the form. */
const shown = () => screen.getByRole('region', { name: 'Ubicación' })
/** Puts the first location of the form, or changes it. */
const locate = async (coordinates: string) => {
  await press(noButton('Añadir ubicación') ? 'Añadir ubicación' : 'Cambiar la ubicación')
  await write(BOX, `${coordinates}{Enter}`)
}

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
  await press(/^Escribirlo a mano/)
  if (name) await write('Nombre', name)
}

const SOL = { lat: 40.41, lng: -3.7, label: 'Sol' }
const SUR = { lat: 40.3, lng: -3.7 }
const NORTE = { lat: 40.5, lng: -3.7, label: 'Norte' }
const LUNA = { id: 'luna', name: 'Café Luna', categoryId: 'cafe', location: SOL, moreLocations: [SUR, NORTE] }

describe('the locations of a place in its form', () => {
  test('adds several, each with its zone, and saves them in their order', async () => {
    await openForm('Café Luna')
    expect(noButton('Añadir otra ubicación')).not.toBeInTheDocument()

    await locate('40.41, -3.7')
    expect(shown()).toHaveTextContent('40.41, -3.7')
    await press('Cambiar la ubicación')
    await write('Zona o dirección', ' Sol ')
    await press('Atrás')
    expect(shown()).toHaveTextContent('Sol')

    // In a new place, the others are among the details.
    await press('Más detalles')
    await press('Añadir otra ubicación')
    await heading('Ubicación')
    expect(field(BOX)).toHaveValue('Café Luna')
    // A new one has no zone yet.
    expect(screen.queryByLabelText('Zona o dirección')).not.toBeInTheDocument()
    await write(BOX, '40.3, -3.7{Enter}')
    expect(rows()).toEqual(['Sol Cambiar', '40.3, -3.7 Cambiar'])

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
    expect(rows()).toEqual(['Sol Cambiar', '40.3, -3.7 Cambiar', 'Norte Cambiar'])

    await press('Cambiar 40.3, -3.7')
    expect(field(BOX)).toHaveValue('')
    expect(field('Zona o dirección')).toHaveValue('')
    await write('Zona o dirección', 'Sur')
    await press('Atrás')
    expect(rows()).toEqual(['Sol Cambiar', 'Sur Cambiar', 'Norte Cambiar'])
    // The name and the category of a saved place are never changed.
    await press('Cambiar Sol 40.41, -3.7')
    await write(BOX, '40.6, -3.7{Enter}')
    expect(rows()).toEqual(['40.6, -3.7 Cambiar', 'Sur Cambiar', 'Norte Cambiar'])
    expect(field('Nombre')).toHaveValue('Café Luna')

    await press('Guardar')
    await heading('Café Luna')
    expect(await db.places.get('luna')).toMatchObject({
      categoryId: 'cafe', location: { lat: 40.6, lng: -3.7 }, moreLocations: [{ ...SUR, label: 'Sur' }, NORTE],
    })
  })

  test('removes them one by one until there is none', async () => {
    await openWith(LUNA)
    await press(/Café Luna/)
    await press('Editar')

    await press('Cambiar Sol 40.41, -3.7')
    await press('Quitar esta ubicación')
    expect(rows()).toEqual(['40.3, -3.7 Cambiar', 'Norte Cambiar'])
    await press('Cambiar Norte 40.5, -3.7')
    await press('Quitar esta ubicación')
    expect(rows()).toEqual([])
    expect(shown()).toHaveTextContent('40.3, -3.7')
    await press('Cambiar la ubicación')
    await press('Quitar esta ubicación')
    expect(button('Añadir ubicación')).toBeInTheDocument()

    await press('Guardar')
    await heading('Café Luna')
    const saved = await db.places.get('luna')
    expect(saved).not.toHaveProperty('location')
    expect(saved).not.toHaveProperty('moreLocations')
  })

  test('the same one cannot be there twice', async () => {
    await openWith(LUNA)
    await press(/Café Luna/)
    await press('Editar')
    await press('Añadir otra ubicación')
    await write(BOX, '40.410000, -3.70{Enter}')
    expect(screen.getByText('Esta ubicación ya está añadida.')).toBeInTheDocument()

    await press('Atrás')
    expect(rows()).toHaveLength(3)
    // Choosing again the one that is being changed is not a repetition.
    await press('Cambiar Sol 40.41, -3.7')
    await write(BOX, '40.41, -3.7{Enter}')
    expect(rows()).toHaveLength(3)
  })

  test('another location found by its name keeps the name of the place, and its address is its zone', async () => {
    vi.mocked(findPlaces).mockResolvedValue({
      places: [{ name: 'Café Luna Sur', address: 'Calle Inventada 3, Madrid', location: { lat: 40.3, lng: -3.7 }, tag: 'amenity bar' }],
    })
    await openForm('Café Luna')
    await locate('40.41, -3.7')
    await press('Más detalles')
    await press('Añadir otra ubicación')
    await press('Buscar')
    await userEvent.click(await screen.findByRole('button', { name: /Café Luna Sur/ }))

    expect(field('Nombre')).toHaveValue('Café Luna')
    expect(rows()).toEqual(['40.41, -3.7 Cambiar', 'Calle Inventada 3, Madrid Cambiar'])
    expect(button('Bar')).toHaveAttribute('aria-pressed', 'false')
  })

  test('says how far each one is, and where the last one comes from', async () => {
    await openWith(LUNA)
    await answerLocation((request) => { request.succeed(40.413, -3.7) })
    await press(/Café Luna/)
    await press('Editar')
    expect(rows()).toEqual(['Sol A 330 m de tiCambiar', '40.3, -3.7 A 13 km de tiCambiar', 'Norte A 9,7 km de tiCambiar'])

    await press('Añadir otra ubicación')
    await press(/^Estoy aquí ahora/)
    await answerLocation((request) => { request.succeed(40.6, -3.7, 23) })

    expect(rows()[3]).toBe('Tu ubicación actual Con un margen de unos 20 mCambiar')
    expect(rows()[0]).toBe('Sol A 330 m de tiCambiar')
  })

  test('the map has a point in each one', async () => {
    await openWith(LUNA)
    await press(/Café Luna/)
    await press('Editar')

    const map = screen.getByRole('group', { name: 'Mapa de la ubicación' })
    await waitFor(() => { expect(map.querySelectorAll('.pin')).toHaveLength(3) })
    expect([...map.querySelectorAll<HTMLElement>('[data-at]')].map((pin) => pin.dataset.at)).toEqual(['40.41,-3.7', '40.3,-3.7', '40.5,-3.7'])
    expect(maps.created[0].options).toMatchObject({ interactive: false, bounds: [[-3.7, 40.3], [-3.7, 40.5]] })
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

  test('its page has a map with all of them, which is the same one when the user moves', async () => {
    await openWith(LUNA)
    await press(/Café Luna/)

    const map = screen.getByRole('group', { name: 'Mapa de la ubicación' })
    await waitFor(() => { expect(map.querySelectorAll('.pin')).toHaveLength(3) })
    // The nearest one is another one, but the map does not have to be drawn again.
    await answerLocation((request) => { request.succeed(40.497, -3.7) })
    expect(screen.getByText('Café · a 330 m')).toBeInTheDocument()
    expect(maps.created).toHaveLength(1)
  })

  test('without a location there is no map', async () => {
    await openWith({ name: 'Café Luna' })
    await press(/Café Luna/)
    expect(screen.queryByRole('group', { name: 'Mapa de la ubicación' })).not.toBeInTheDocument()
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
    await locate('40.4101, -3.7')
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
    await locate('40.5, -3.7')
    await press('Cambiar la ubicación')
    await write('Zona o dirección', 'Norte')
    await press('Atrás')

    await press(JOIN)

    await heading('Café Luna')
    expect(confirm).not.toHaveBeenCalled()
    expect(await db.places.toArray()).toMatchObject([
      { id: 'luna', location: SOL, moreLocations: [NORTE], notes: 'Prestan juegos', rating: 4, visited: true },
    ])
  })

  test('adds several at the same time', async () => {
    await openForm('Café Luna', { ...LUNA, moreLocations: undefined })
    await locate('40.5, -3.7')
    await press('Más detalles')
    await press('Añadir otra ubicación')
    await write(BOX, '40.3, -3.7{Enter}')

    await press('Añadir estas ubicaciones a «Café Luna»')

    await heading('Café Luna')
    expect(await db.places.get('luna')).toMatchObject({ moreLocations: [{ lat: 40.5, lng: -3.7 }, SUR] })
  })

  test('says what would be lost before adding the location', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    await openForm('Café Luna', { ...LUNA, moreLocations: undefined })
    await locate('40.5, -3.7')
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
    await press('Más detalles')
    await userEvent.upload(field('Archivo de la foto'), new File(['x'], 'foto.png', { type: 'image/png' }))
    await press(/^Café Luna/)
    expect(confirm).toHaveBeenCalledOnce()
  })

  test('keeps what was written when the location cannot be added', async () => {
    await openForm('Café Luna', { ...LUNA, moreLocations: undefined })
    await locate('40.5, -3.7')
    vi.spyOn(db.places, 'update').mockRejectedValue(new Error('Full'))
    vi.spyOn(db.places, 'put').mockRejectedValue(new Error('Full'))

    await press(JOIN)

    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar. Inténtalo de nuevo.')
    expect(shown()).toHaveTextContent('40.5, -3.7')
    expect(button(JOIN)).toBeEnabled()
  })
})
