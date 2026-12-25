import { expect, test } from 'vitest'
import citiesText from '../geo/cities.txt?raw'
import { parseCities } from './cities'
import { describeTown, readCountry, readTown, townsFound, townsInList } from './town'

test.each([
  ['', []],
  [' , ', []],
  ['Madrid', [{ name: 'Madrid' }]],
  ['Madrid, España', [{ name: 'Madrid', country: 'ES' }]],
  ['madrid ,  ESPAÑA', [{ name: 'madrid', country: 'ES' }]],
  ['Springfield, Illinois, EE. UU.', [{ name: 'Springfield', region: 'Illinois', country: 'US' }]],
  ['Springfield, Illinois', [{ name: 'Springfield', region: 'Illinois' }]],
  // Written without a comma.
  ['Madrid España', [{ name: 'Madrid España' }, { name: 'Madrid', country: 'ES' }]],
  ['Leeds Reino Unido', [{ name: 'Leeds Reino Unido' }, { name: 'Leeds', country: 'GB' }]],
  ['Ciudad de México', [{ name: 'Ciudad de México' }, { name: 'Ciudad de', country: 'MX' }]],
  // A country alone is a town with its name.
  ['Singapur', [{ name: 'Singapur' }]],
  // The province of Spain, not the island.
  ['Motril, Granada', [{ name: 'Motril', region: 'Granada' }]],
])('reads the town %j', (text, ways) => { expect(readTown(text)).toStrictEqual(ways) })

test.each([
  ['España', 'ES'], ['Madrid, España', 'ES'], ['Madrid España', 'ES'], ['', undefined], ['Madrid', undefined],
])('reads the country of %j', (text, country) => { expect(readCountry(text)).toBe(country) })

test('writes a town to look for it', () => {
  expect(describeTown({ name: 'Aldea' })).toBe('Aldea')
  expect(describeTown({ name: 'Aldea', region: 'Umbría', country: 'IT' })).toBe('Aldea, Umbría, Italia')
})

const CITIES = parseCities([
  'CO\tMadrid\t\t4.73\t-74.26', 'ES\tMadrid\t\t40.42\t-3.70\tM', 'IT\tFlorencia\tFirenze\t43.78\t11.25',
  'US\tSpringfield\t\t37.22\t-93.30\t\tMisuri', 'US\tSpringfield\t\t39.80\t-89.64\t\tIllinois',
].join('\n'))
const labels = (...input: Parameters<typeof townsInList>) => townsInList(...input).map(({ label }) => label)
const SEVILLE = { lat: 37.39, lng: -5.98 }
const BOGOTA = { lat: 4.71, lng: -74.07 }

test('of the cities with the same name, the nearest to the user goes first', () => {
  expect(labels(CITIES, { name: 'madrid' }, SEVILLE)).toEqual(['Madrid, España', 'Madrid, Colombia'])
  expect(labels(CITIES, { name: 'Madrid' }, BOGOTA)).toEqual(['Madrid, Colombia', 'Madrid, España'])
})

test('without knowing where the user is, the most populated goes first', () => {
  expect(labels(CITIES, { name: 'Madrid' })).toEqual(['Madrid, Colombia', 'Madrid, España'])
})

test('the country and the region choose the city', () => {
  expect(labels(CITIES, { name: 'Madrid', country: 'CO' }, SEVILLE)).toEqual(['Madrid, Colombia'])
  expect(labels(CITIES, { name: 'Springfield', region: 'illinois' })).toEqual(['Springfield, Illinois, Estados Unidos'])
  // A region that the list does not have is ignored.
  expect(labels(CITIES, { name: 'Madrid', region: 'Centro', country: 'ES' })).toEqual(['Madrid, España'])
})

test('if all of them are far and abroad, the distance to the user says nothing', () => {
  // Illinois is nearer to Seville.
  expect(labels(CITIES, { name: 'Springfield', country: 'US' }, SEVILLE)[0]).toBe('Springfield, Misuri, Estados Unidos')
  expect(labels(CITIES, { name: 'Springfield', country: 'US' }, { lat: 40, lng: -90 })[0])
    .toBe('Springfield, Illinois, Estados Unidos')
})

test('finds a city by its name in another language, but only with its whole name', () => {
  expect(labels(CITIES, { name: 'FIRENZE' }, SEVILLE)).toEqual(['Florencia, Italia'])
  expect(labels(CITIES, { name: 'Flor' }, SEVILLE)).toEqual([])
})

const found = (name: string, address: string, lat: number, country?: string) => ({ name, address, location: { lat, lng: 0 }, country })

test('of the towns of the Internet, those with exactly that name are the good ones', () => {
  const places = [found('Aldea Vieja', 'España', 40, 'ES'), found('Áldea', 'Umbría, Italia', 43, 'IT'), found('Aldea', '', 41, 'ES')]

  expect(townsFound(places, { name: 'aldea' }).map(({ label }) => label)).toEqual(['Áldea, Umbría, Italia', 'Aldea'])
  expect(townsFound(places, { name: 'Aldea' }, { lat: 40, lng: 0 }).map(({ label }) => label)).toEqual(['Aldea', 'Áldea, Umbría, Italia'])
  expect(townsFound(places, { name: 'Aldea', country: 'IT' })).toEqual([{ label: 'Áldea, Umbría, Italia', location: { lat: 43, lng: 0 } }])
  // Its name there can be another one.
  expect(townsFound(places, { name: 'Pueblo', country: 'ES' }).map(({ label }) => label)).toEqual(['Aldea Vieja, España', 'Aldea'])
  expect(townsFound(places, { name: 'Aldea', country: 'FR' }, SEVILLE)).toEqual([])
})

test('from anywhere in the mainland of Spain, a repeated name is the Spanish city', () => {
  const cities = parseCities(citiesText)
  for (const name of ['Madrid', 'Valencia', 'Toledo', 'Mérida', 'Córdoba', 'Santiago de Compostela', 'Cartagena']) {
    expect(labels(cities, { name }, { lat: 40.4, lng: -3.7 })[0], name).toBe(`${name}, España`)
  }
})
