import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { fakeGeolocation, type DeviceAnswer } from '../../tests/fixtures/geolocation'
import { resetMaps } from '../../tests/fixtures/maplibre'
import { samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import { draftsDb } from '../data/drafts'
import { parseCities } from '../domain/cities'
import { useAppUpdate } from '../platform/appUpdate'
import { loadCities } from '../platform/cityList'
import { readCopiedText } from '../platform/clipboard'
import { findPlaces, type SearchResult } from '../platform/geocoder'
import { App } from './App'

vi.mock('maplibre-gl', () => import('../../tests/fixtures/maplibre'))
vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/geocoder', () => ({ findPlaces: vi.fn() }))
vi.mock('../platform/cityList', () => ({ loadCities: vi.fn() }))
vi.mock('../platform/clipboard', () => ({ readCopiedText: vi.fn() }))

const CITIES = parseCities('CO\tMadrid\t\t4.73\t-74.26\nES\tMadrid\t\t40.42\t-3.70\tM\nIT\tRoma\t\t41.89\t12.48')
const PRADO = { lat: 40.413812, lng: -3.692188 }
const HERE = { lat: 40.413, lng: -3.7 }
const ALFIL = {
  name: 'Café Alfil', address: 'Calle Inventada 3, Madrid', location: { lat: 40.41, lng: -3.7 }, tag: 'amenity cafe',
}
const BOOKS = { name: 'Librería Alfil', address: 'Madrid', location: { lat: 40.42, lng: -3.7 }, tag: 'shop books' }
const PEAK = { name: 'Pico Inventado', address: '', location: { lat: 40.9, lng: -3.9 } }
const ALDEA = { name: 'Aldea', address: 'España', location: { lat: 40.3, lng: -3.5 }, country: 'ES', isTown: true as const }

let requests: DeviceAnswer[]
/** Answers each search, in order. */
let answers: ((result: SearchResult) => void)[]
const answer = (i: number, result: SearchResult) => act(async () => { answers[i](result); await Promise.resolve() })

beforeEach(() => {
  resetMaps()
  fakeDarkMode()
  requests = fakeGeolocation().requests
  answers = []
  vi.mocked(useAppUpdate).mockReturnValue({ available: false, apply: vi.fn() })
  vi.mocked(loadCities).mockReset().mockResolvedValue(CITIES)
  vi.mocked(readCopiedText).mockReset()
  vi.mocked(findPlaces).mockReset().mockImplementation(() => new Promise((resolve) => { answers.push(resolve) }))
})

afterEach(async () => {
  await db.delete()
  await db.open()
})

// Without pauses between keys.
const userEvent = events.setup({ delay: null })

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const noButton = (name: string | RegExp) => screen.queryByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const box = () => screen.getByLabelText('Nombre o Plus Code')
const name = () => screen.getByLabelText('Nombre')
const heading = (title: string) => screen.findByRole('heading', { level: 1, name: title })
const outside = (title = 'Buscar en Google Maps') => screen.getByRole('link', { name: `${title} Copia allí su Plus Code y pégalo arriba` })
/** The row of a result, or of a saved place. */
const row = (text: string) => within(screen.getByText(text).closest('li') as HTMLElement).getByRole('button')
const rowsOf = (title: string | RegExp) => {
  const section = screen.queryByRole('heading', { level: 2, name: title })?.parentElement
  return section ? within(section).getAllByRole('listitem').map(({ textContent }) => textContent) : []
}
/** What is said of the location that was chosen. */
const shown = () => screen.findByRole('region', { name: 'Ubicación' })
const chosenCategory = () => within(screen.getByRole('group', { name: 'Categoría' }))
  .queryByRole('button', { pressed: true })?.textContent

/** Opens the search of a new place. The user is there, if it is known. */
async function openSearch({ user, places = [] }: { user?: { lat: number; lng: number }; places?: Parameters<typeof samplePlace>[0][] } = {}) {
  await db.places.bulkAdd(places.map(samplePlace))
  render(<App />)
  await heading('Sitios')
  if (user) await act(async () => { requests[0].succeed(user.lat, user.lng); await Promise.resolve() })
  await press('Añadir sitio')
}

/** Searches this text and answers it. */
async function searchFor(text: string, ...places: Extract<SearchResult, { places: unknown }>['places']) {
  await userEvent.clear(box())
  await userEvent.type(box(), text)
  await press('Buscar')
  await answer(answers.length - 1, { places })
}

const save = async (title: string) => {
  await press('Guardar')
  await heading(title)
  return db.places.toArray()
}

describe('looking for a place by its name', () => {
  test('searches only when asked, and says what each result is and how far', async () => {
    await openSearch({ user: HERE })
    expect(button('Pegar')).toBeInTheDocument()
    await userEvent.type(box(), 'alfil')
    expect(noButton('Pegar')).not.toBeInTheDocument()
    expect(findPlaces).not.toHaveBeenCalled()

    await press('Buscar')
    expect(vi.mocked(findPlaces).mock.calls).toEqual([['alfil', HERE]])
    expect(screen.getByText('Buscando...')).toBeInTheDocument()
    expect(button('Buscar')).toBeDisabled()
    await answer(0, { places: [ALFIL, BOOKS, PEAK, ALDEA] })

    expect(screen.queryByText('Buscando...')).not.toBeInTheDocument()
    expect(rowsOf('Resultados de OpenStreetMap')).toEqual([
      'Café AlfilCafé · Calle Inventada 3, Madrid330 m', 'Librería AlfilLibrería · Madrid780 m', 'Pico InventadoOtro lugar57 km',
      'AldeaCiudad o pueblo · España21 km',
    ])
    expect(screen.getByRole('link', { name: 'OpenStreetMap' })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright')
  })

  test('a result fills in the name, the location and the category, and it is saved', async () => {
    await openSearch({ user: HERE })
    await searchFor('alfil', ALFIL)
    await userEvent.click(row('Café Alfil'))

    expect(await shown()).toHaveTextContent('Calle Inventada 3, Madrid A 330 m de ti')
    expect(name()).toHaveValue('Café Alfil')
    expect(chosenCategory()).toBe('Café')
    expect(screen.getByText('Sugerida según el buscador.')).toBeInTheDocument()
    expect(await save('Café Alfil')).toMatchObject([{
      name: 'Café Alfil', categoryId: 'cafe', visited: false, location: { ...ALFIL.location, label: 'Calle Inventada 3, Madrid' },
    }])
  })

  test('the suggested category can be changed or removed, and says no more where it came from', async () => {
    await openSearch()
    await searchFor('alfil', ALFIL)
    await userEvent.click(row('Café Alfil'))
    await press('Café')
    expect(chosenCategory()).toBeUndefined()
    await press('Bar')

    expect(screen.queryByText('Sugerida según el buscador.')).not.toBeInTheDocument()
    expect(await save('Café Alfil')).toMatchObject([{ categoryId: 'bar' }])
  })

  test('a result without address or known type has only its name', async () => {
    await openSearch()
    await searchFor('pico', PEAK)
    await userEvent.click(row('Pico Inventado'))

    expect(await shown()).toHaveTextContent('Pico Inventado')
    expect(chosenCategory()).toBeUndefined()
    const [saved] = await save('Pico Inventado')
    expect(saved).toMatchObject({ categoryId: 'other' })
    expect(saved.location).toEqual(PEAK.location)
  })

  test('going back keeps the results, and another one changes only what the user has not written', async () => {
    await openSearch()
    await searchFor('alfil', ALFIL, BOOKS)
    await userEvent.click(row('Café Alfil'))
    await press('Visitado')
    await press('Atrás')
    expect(rowsOf(/^Resultados/)).toHaveLength(2)

    await userEvent.click(row('Librería Alfil'))
    expect(name()).toHaveValue('Librería Alfil')
    expect(chosenCategory()).toBe('Tienda')
    expect(button('Visitado')).toHaveAttribute('aria-pressed', 'true')

    await userEvent.type(name(), ' vieja')
    await press('Restaurante')
    await press('Atrás')
    await userEvent.click(row('Café Alfil'))
    expect(name()).toHaveValue('Librería Alfil vieja')
    expect(chosenCategory()).toBe('Restaurante')
    expect(await shown()).toHaveTextContent('Calle Inventada 3')
  })

  test('the location of a new place can be changed for another result', async () => {
    await openSearch()
    await searchFor('alfil', ALFIL)
    await userEvent.click(row('Café Alfil'))
    await press('Cambiar la ubicación')
    await heading('Ubicación')
    expect(noButton(/^Escribirlo a mano/)).not.toBeInTheDocument()

    await searchFor('libreria', BOOKS)
    expect(rowsOf('Ya lo tienes guardado')).toEqual([])
    await userEvent.click(row('Librería Alfil'))

    expect(name()).toHaveValue('Librería Alfil')
    expect(await save('Librería Alfil')).toMatchObject([{ categoryId: 'shop', location: BOOKS.location }])
  })

  test.each([
    [{ places: [] }, 'No hay resultados. Prueba con menos palabras o añade la ciudad.'],
    [{ problem: 'offline' }, 'Para buscar por el nombre hace falta conexión. Pega su Plus Code o guarda el sitio sin ubicación.'],
    [{ problem: 'unavailable' }, 'El buscador no responde. Inténtalo más tarde, pega su Plus Code o guarda el sitio sin ubicación.'],
  ] as const)('explains %j, and the place can be saved without a location', async (result, message) => {
    await openSearch()
    await userEvent.type(box(), ' Alfil {Enter}')
    expect(box()).not.toHaveFocus()
    await answer(0, result as SearchResult)
    expect(screen.getByText(message)).toBeInTheDocument()

    await press('Guardar «Alfil» sin ubicación')
    expect(name()).toHaveValue('Alfil')
    expect(await save('Alfil')).toMatchObject([{ name: 'Alfil', categoryId: 'other' }])
  })

  test('says that the location can be added later when it is not a new place', async () => {
    await openSearch()
    await press(/^Escribirlo a mano/)
    await press('Añadir ubicación')
    await userEvent.type(box(), 'Alfil{Enter}')
    await answer(0, { problem: 'offline' })

    expect(screen.getByText(/Pega su Plus Code o añade la ubicación más tarde\.$/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '¿No está?' })).toBeInTheDocument()
    expect(button(/^Estoy aquí ahora/)).toBeInTheDocument()
  })

  test('does not search without text', async () => {
    await openSearch()
    await userEvent.type(box(), '  {Enter}')
    expect(button('Buscar')).toBeDisabled()
    expect(findPlaces).not.toHaveBeenCalled()
  })

  test('a late answer changes nothing', async () => {
    await openSearch()
    await userEvent.type(box(), 'pico{Enter}')
    await userEvent.clear(box())
    await userEvent.type(box(), 'alfil{Enter}')
    await answer(0, { places: [PEAK] })
    expect(rowsOf(/^Resultados/)).toEqual([])
    expect(screen.getByText('Buscando...')).toBeInTheDocument()

    // Nor when the user has already gone on.
    await press(/^Escribirlo a mano/)
    await answer(1, { places: [ALFIL] })
    expect(name()).toHaveValue('alfil')
    await press('Atrás')
    expect(rowsOf(/^Resultados/)).toEqual([])
  })
})

describe('the places that are already saved', () => {
  test('are apart from the results, and open', async () => {
    await openSearch({ user: HERE, places: [
      { id: 'club', name: 'Club Alfil', categoryId: 'leisure', location: { lat: 40.42, lng: -3.7 } },
      { name: 'Bar', tags: ['alfil'] }, { name: 'El alfil de Álvaro' },
    ] })
    await searchFor('alfil', ALFIL)
    expect(rowsOf('Ya lo tienes guardado')).toEqual(['Club AlfilDeporte y ocio780 mPendiente', 'El alfil de ÁlvaroOtrosPendiente'])

    await userEvent.click(row('Club Alfil'))
    await heading('Club Alfil')
    expect(button('Editar')).toBeInTheDocument()
  })

  test('are also there without connection, and none if no name matches', async () => {
    await openSearch({ places: [{ name: 'Club Alfil' }] })
    await userEvent.type(box(), 'alfil{Enter}')
    await answer(0, { problem: 'offline' })
    expect(rowsOf('Ya lo tienes guardado')).toEqual(['Club AlfilOtrosPendiente'])

    await userEvent.clear(box())
    await userEvent.type(box(), 'torre{Enter}')
    await answer(1, { places: [] })
    expect(rowsOf('Ya lo tienes guardado')).toEqual([])
  })

  test('a result with the name of a saved one can be added to it without asking anything', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    await openSearch({ places: [{ id: 'cafe', name: 'Café Alfil', location: { lat: 40.5, lng: -3.7 } }] })
    await searchFor('alfil', ALFIL)
    await userEvent.click(screen.getByText('Calle Inventada 3, Madrid', { exact: false }))
    await press('Añadir esta ubicación a «Café Alfil»')

    await heading('Café Alfil')
    expect(confirm).not.toHaveBeenCalled()
    expect(await db.places.toArray()).toMatchObject([{ id: 'cafe', categoryId: 'other', moreLocations: [ALFIL.location] }])
  })
})

describe('being there', () => {
  test('uses where the user is, with its margin, and what was written as the name', async () => {
    await openSearch()
    await userEvent.type(box(), 'Mirador')
    await press(/^Estoy aquí ahora/)
    expect(button(/^Buscando tu ubicación/)).toBeDisabled()
    await act(async () => { requests[1].succeed(40.41677541, -3.70379021, 23); await Promise.resolve() })

    expect(await shown()).toHaveTextContent('Tu ubicación actual Con un margen de unos 20 m')
    expect(await save('Mirador')).toMatchObject([{ location: { lat: 40.416775, lng: -3.70379 } }])
  })

  test('never claims to be more precise than 10 metres', async () => {
    await openSearch()
    await press(/^Estoy aquí ahora/)
    await act(async () => { requests[1].succeed(40, -3, 3); await Promise.resolve() })
    expect(await shown()).toHaveTextContent('Con un margen de unos 10 m')
    expect(name()).toHaveValue('')
    expect(button('Guardar')).toBeDisabled()
  })

  test.each([
    ['denied', 'Rincones no tiene permiso para ver tu ubicación. Revísalo en Ajustes > Privacidad y seguridad > Localización.'],
    ['timeout', 'No se ha podido encontrar tu ubicación. Inténtalo de nuevo o pega su Plus Code.'],
  ] as const)('explains why there is no position (%s) and lets try again', async (reason, text) => {
    await openSearch()
    await press(/^Estoy aquí ahora/)
    await act(async () => { requests[1].fail(reason); await Promise.resolve() })
    expect(screen.getByText(text)).toBeInTheDocument()

    await press(/^Estoy aquí ahora/)
    expect(screen.queryByText(text)).not.toBeInTheDocument()
    await act(async () => { requests[2].succeed(40, -3); await Promise.resolve() })
    expect(await shown()).toBeInTheDocument()
  })

  test('what the user writes wins over a position that arrives later', async () => {
    await openSearch()
    await press(/^Estoy aquí ahora/)
    await userEvent.type(box(), 'x')
    expect(button(/^Estoy aquí ahora/)).toBeEnabled()
    await act(async () => { requests[1].succeed(40, -3); await Promise.resolve() })
    expect(box()).toHaveValue('x')
  })
})

describe('Plus Codes and coordinates', () => {
  const paste = async (text: string) => {
    await userEvent.click(box())
    await userEvent.paste(text)
  }

  test.each([
    ['the button', async () => { await press('Pegar') }], ['the menu of the phone', () => paste('C875+G4 Madrid')],
  ])('a code pasted with %s is read at once, without the Internet', async (_way, action) => {
    vi.mocked(readCopiedText).mockResolvedValue('C875+G4 Madrid')
    await openSearch({ user: HERE })
    await action()

    expect(await shown()).toHaveTextContent('Plus Code de Madrid, España A 670 m de ti')
    expect(findPlaces).not.toHaveBeenCalled()
    await userEvent.type(name(), 'Museo Inventado')
    expect((await save('Museo Inventado'))[0].location).toEqual(PRADO)
  })

  test('the name with which the user went to Google Maps is kept when they come back with a code', async () => {
    vi.mocked(readCopiedText).mockResolvedValue('C875+G4 Madrid')
    await openSearch()
    expect(outside()).toHaveAttribute('href', 'https://www.google.com/maps/@?api=1&map_action=map')
    await searchFor('cascada inventada')
    const link = outside('Buscar «cascada inventada» en Google Maps')
    expect(link).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=cascada+inventada')
    expect(link).toHaveAttribute('target', '_blank')
    await userEvent.click(link)
    // If the phone closes the app meanwhile, there is something to continue.
    await waitFor(async () => { expect(await draftsDb.drafts.count()).toBe(1) })

    await press('Pegar')
    expect(await shown()).toHaveTextContent('Plus Code de Madrid')
    expect(name()).toHaveValue('cascada inventada')

    // It is only for that time, and not for something else.
    await press('Atrás')
    await userEvent.clear(box())
    await press('Pegar')
    await shown()
    expect(name()).toHaveValue('')
  })

  test('a name looked for before is not given to another point', async () => {
    vi.mocked(readCopiedText).mockResolvedValue('40.5, -3.6')
    await openSearch()
    await searchFor('alfil', ALFIL)
    await userEvent.click(row('Café Alfil'))
    await press('Atrás')
    await userEvent.clear(box())
    await press('Pegar')

    expect(await shown()).toHaveTextContent('40.5, -3.6')
    expect(name()).toHaveValue('')
    expect(chosenCategory()).toBeUndefined()
  })

  test('changing the location with a code never deletes the name that the place has', async () => {
    vi.mocked(readCopiedText).mockResolvedValue('40.5, -3.6')
    await openSearch()
    await press(/^Escribirlo a mano/)
    await userEvent.type(name(), 'Luna')
    await press('Añadir ubicación')
    // The box has the name of the place.
    await press(/^Estoy aquí ahora/)
    await act(async () => { requests[1].succeed(40, -3); await Promise.resolve() })
    for (const point of ['40.5, -3.6', '40.7, -3.6']) {
      await press('Cambiar la ubicación')
      await paste(point)
      expect(await shown()).toHaveTextContent(point)
      expect(name()).toHaveValue('Luna')
    }
  })

  test('a location added later does not delete the name with which the place was looked for, nor its category', async () => {
    await openSearch()
    await searchFor('luna')
    await press('Guardar «luna» sin ubicación')
    await press('Añadir ubicación')
    await userEvent.clear(box())
    await paste('40.5, -3.6')
    expect(name()).toHaveValue('luna')

    // A result does know its complete name.
    await press('Cambiar la ubicación')
    await searchFor('luna', { ...ALFIL, name: 'Café Luna' })
    await userEvent.click(row('Café Luna'))
    expect(name()).toHaveValue('Café Luna')
    await press('Cambiar la ubicación')
    await paste('40.7, -3.6')
    expect(name()).toHaveValue('Café Luna')
    expect(chosenCategory()).toBe('Café')
  })

  test('from Google Maps without having written anything, there is no name', async () => {
    await openSearch()
    await userEvent.click(outside())
    await press(/^Escribirlo a mano/)
    expect(name()).toHaveValue('')
    expect(await draftsDb.drafts.count()).toBe(0)
  })

  test('to look for the location of a named place, Google Maps receives its name', async () => {
    await openSearch()
    await press(/^Escribirlo a mano/)
    await userEvent.type(name(), ' Bar Torre ')
    await press('Añadir ubicación')
    await userEvent.clear(box())
    expect(outside()).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=Bar+Torre')
    await userEvent.click(outside())
    await press('Atrás')
    expect(name()).toHaveValue(' Bar Torre ')
  })

  test('a code written by hand is read only when asked', async () => {
    await openSearch()
    await userEvent.type(box(), 'c875+g4 madrid, españa')
    expect(loadCities).not.toHaveBeenCalled()
    await press('Buscar')
    expect(await shown()).toHaveTextContent('Plus Code de Madrid, España')
    expect(name()).toHaveValue('')
  })

  test('a pasted code without its city waits, in case the city is written after it', async () => {
    await openSearch({ user: { lat: 40.5, lng: -3.6 } })
    await paste('C875+G4')
    expect(box()).toHaveValue('C875+G4')
    expect(screen.getByText('Escribe detrás su ciudad. Si está cerca de ti, pulsa Buscar.')).toBeInTheDocument()
    await userEvent.type(box(), ' Roma{Enter}')
    expect(await shown()).toHaveTextContent('Plus Code de Roma, Italia')
  })

  test('without a city it is read near the user, and it says so', async () => {
    await openSearch({ user: HERE })
    await userEvent.type(box(), 'C875+G4{Enter}')
    expect(await shown()).toHaveTextContent('Plus Code A 670 m de ti')
    expect(screen.getByText('Si es de otra ciudad, vuelve a escribirlo con ella detrás.')).toBeInTheDocument()
    expect(noButton('Cambiar de ciudad')).not.toBeInTheDocument()
  })

  test('says that the city is missing, or that it was not found', async () => {
    await openSearch()
    await userEvent.type(box(), 'C875+G4{Enter}')
    expect(await screen.findByText('Falta la ciudad. Escríbela detrás del código. Ejemplo: C875+G4 Madrid')).toBeInTheDocument()

    await userEvent.type(box(), ' Aldea{Enter}')
    expect(await screen.findByText('Leyendo el Plus Code...')).toBeInTheDocument()
    await waitFor(() => { expect(answers).toHaveLength(1) })
    await answer(0, { problem: 'unavailable' })
    expect(screen.getByText(/^«Aldea» no está en la lista de la app y el buscador no responde\./)).toBeInTheDocument()
    // Only the town left the phone.
    expect(vi.mocked(findPlaces).mock.calls).toEqual([['Aldea', undefined, true]])

    await press('Buscar')
    await waitFor(() => { expect(answers).toHaveLength(2) })
    await answer(1, { places: [ALDEA] })
    expect(await shown()).toHaveTextContent('Plus Code de Aldea, España')
  })

  test('what is written while a town is looked for wins', async () => {
    await openSearch()
    await userEvent.type(box(), 'C875+G4 Aldea{Enter}')
    await waitFor(() => { expect(answers).toHaveLength(1) })
    await userEvent.type(box(), 'x')
    await answer(0, { places: [ALDEA] })
    expect(box()).toHaveValue('C875+G4 Aldeax')
    expect(screen.queryByText('Leyendo el Plus Code...')).not.toBeInTheDocument()
  })

  test('the city of a code can be changed for another with its name', async () => {
    await openSearch({ user: HERE })
    await paste('C875+G4 Madrid')
    await shown()
    await press('Cambiar de ciudad')
    await press('Madrid, Colombia')

    expect(await shown()).toHaveTextContent(/^Plus Code de Madrid, Colombia A [\d.]+ km de ti/)
    await userEvent.type(name(), 'Bar')
    expect((await save('Bar'))[0].location).toEqual({ lat: 4.413813, lng: -74.692188 })
  })

  test('another city with the same name can be looked for by internet', async () => {
    await openSearch()
    await paste('C875+G4 Madrid, España')
    await shown()
    await press('Cambiar de ciudad')
    await press('Buscar otra por internet')
    await answer(0, { places: [{ ...ALDEA, name: 'Madrid', address: 'Aragón, España', location: { lat: 41.5, lng: -0.9 } }] })
    await press('Madrid, Aragón, España')

    expect(await shown()).toHaveTextContent('Plus Code de Madrid, Aragón, España')
    await userEvent.type(name(), 'Bar')
    expect((await save('Bar'))[0].location).toEqual({ lat: 41.413812, lng: -0.692188 })
  })

  test('changing the city does not repeat a location that is already there', async () => {
    await openSearch({ user: HERE })
    await paste('4.413813, -74.692188')
    await press('Más detalles')
    await press('Añadir otra ubicación')
    await paste('C875+G4 Madrid')
    await screen.findByRole('region', { name: 'Ubicaciones' })
    await press('Cambiar de ciudad')
    await press('Madrid, Colombia')
    expect(screen.getAllByRole('listitem').map(({ textContent }) => textContent))
      .toEqual([expect.stringMatching(/^4\.413813, -74\.692188 A /), expect.stringMatching(/^Plus Code de Madrid, España A /)])
  })

  test('coordinates are accepted, and what only looks like them never leaves the phone', async () => {
    await openSearch()
    await userEvent.type(box(), '95.1, 200{Enter}')
    expect(screen.getByText('No reconozco estas coordenadas. Ejemplo: 40.41, -3.70')).toBeInTheDocument()
    expect(findPlaces).not.toHaveBeenCalled()

    await userEvent.clear(box())
    await paste('(40.41, -3.70)')
    expect(await shown()).toHaveTextContent('40.41, -3.7')
  })

  test('any other pasted text is written, and waits', async () => {
    vi.mocked(readCopiedText).mockResolvedValueOnce('Café Alfil')
    await openSearch()
    await press('Pegar')
    await waitFor(() => { expect(box()).toHaveValue('Café Alfil') })
    expect(findPlaces).not.toHaveBeenCalled()

    // The menu of the phone writes it where the user is.
    const event = createEvent.paste(box(), { clipboardData: { getData: () => 'Luna' } })
    fireEvent(box(), event)
    expect(event.defaultPrevented).toBe(false)
  })

  test.each([
    ['', 'No hay ningún texto copiado.'],
    [undefined, 'No se ha podido leer lo que has copiado. Mantén pulsado el cuadro y elige Pegar.'],
  ])('explains that nothing could be pasted (%s)', async (copied, message) => {
    vi.mocked(readCopiedText).mockResolvedValue(copied)
    await openSearch()
    await press('Pegar')
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(box()).toHaveFocus()
  })
})
