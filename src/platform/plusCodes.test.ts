import { beforeEach, expect, test, vi } from 'vitest'
import { parseCities } from '../domain/cities'
import { loadCities } from './cityList'
import { findPlaces } from './geocoder'
import { countryAt, readPlusCode, searchTown } from './plusCodes'

vi.mock('./geocoder', () => ({ findPlaces: vi.fn() }))
vi.mock('./cityList', () => ({ loadCities: vi.fn() }))

const CITIES = parseCities('CO\tMadrid\t\t4.73\t-74.26\nES\tMadrid\t\t40.42\t-3.70\tM\nMX\tCiudad de México\t\t19.43\t-99.13')
const NEAR = { lat: 40.5, lng: -3.6 }
const ALDEA = { name: 'Aldea', address: 'España', location: { lat: 40.3, lng: -3.5 }, country: 'ES' }
const code = (town: string, digits = 'C875+G4') => ({ code: digits, town })
const PRADO = { lat: expect.closeTo(40.4138125, 9) as number, lng: expect.closeTo(-3.6921875, 9) as number }

beforeEach(() => {
  vi.mocked(loadCities).mockReset().mockResolvedValue(CITIES)
  vi.mocked(findPlaces).mockReset()
})

test('a code with a city of the list is read without the Internet', async () => {
  expect(await readPlusCode(code('Madrid'), NEAR, true)).toEqual({
    code: 'C875+G4', location: PRADO, country: undefined, written: { name: 'Madrid' }, canSearch: true,
    towns: [
      { label: 'Madrid, España', location: { lat: 40.42, lng: -3.7 } }, { label: 'Madrid, Colombia', location: { lat: 4.73, lng: -74.26 } },
    ],
  })
  expect(await readPlusCode(code('Madrid España'), undefined, false)).toMatchObject({ location: PRADO, country: 'ES' })
  // The whole name goes before taking its end for a country.
  expect(await readPlusCode(code('Ciudad de México'), NEAR, true)).toMatchObject({ written: { name: 'Ciudad de México' } })
  expect(findPlaces).not.toHaveBeenCalled()
})

test('a complete code needs nothing else', async () => {
  const digits = '8CGRC875+G4'

  expect(await readPlusCode(code('', digits), undefined, false))
    .toEqual({ code: digits, location: PRADO, country: undefined, towns: [], canSearch: false })
  expect(await readPlusCode(code('España', digits), undefined, false)).toMatchObject({ country: 'ES' })
  expect(loadCities).not.toHaveBeenCalled()
})

test('without a town, it is read near the user if possible', async () => {
  expect(await readPlusCode(code(''), NEAR, true))
    .toEqual({ code: 'C875+G4', location: PRADO, towns: [], canSearch: false, isNearUser: true })
  expect(await readPlusCode(code(''), undefined, true)).toEqual({ problem: 'noTown' })
  expect(await readPlusCode(code(''), NEAR, false)).toEqual({ problem: 'noTown' })
})

test('of a town that is not in the list, only its name is sent', async () => {
  vi.mocked(findPlaces).mockResolvedValue({ places: [ALDEA] })

  expect(await readPlusCode(code('Aldea, España'), NEAR, true)).toEqual({
    code: 'C875+G4', location: PRADO, country: 'ES', written: { name: 'Aldea', country: 'ES' }, canSearch: false,
    towns: [{ label: 'Aldea, España', location: ALDEA.location }],
  })
  expect(vi.mocked(findPlaces).mock.calls).toEqual([['Aldea, España', undefined, true]])
})

test('if the list cannot be opened, the town is looked for on the Internet', async () => {
  vi.mocked(loadCities).mockRejectedValue(new Error('Load failed'))
  vi.mocked(findPlaces).mockResolvedValue({ places: [{ ...ALDEA, name: 'Madrid' }] })

  expect(await readPlusCode(code('Madrid'), NEAR, true)).toMatchObject({ location: PRADO, canSearch: false })
})

test('says why a town was not found', async () => {
  vi.mocked(findPlaces).mockResolvedValueOnce({ places: [] }).mockResolvedValueOnce({ problem: 'offline' })
    .mockResolvedValueOnce({ problem: 'unavailable' })

  expect(await readPlusCode(code('Aldea'), NEAR, true)).toEqual({ problem: 'unknown', town: 'Aldea' })
  expect(await readPlusCode(code('Aldea'), NEAR, true)).toEqual({ problem: 'offline', town: 'Aldea' })
  expect(await searchTown({ name: 'Aldea', country: 'IT' })).toEqual({ problem: 'unavailable', town: 'Aldea, Italia' })
})

test.each([
  ['ES', 40.4138, -3.6922], ['IT', 42.01, 13.01], ['JP', 35.69, 139.69], ['LS', -29.5, 28.2],
  // On the coast, and a territory without an outline.
  ['ES', 36.53, -6.3], ['GI', 36.14, -5.35],
])('knows that a point is in %s', async (country, lat, lng) => {
  expect(await countryAt({ lat, lng })).toBe(country)
})
