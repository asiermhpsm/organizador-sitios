import { expect, test } from 'vitest'
import { describeDestination, parseCities, searchDestinations, withoutListed, type Destination } from './cities'

const CITIES = parseCities([
  'US\tSan Antonio\t\t29.42\t-98.49',
  'AR\tCórdoba\t\t-31.41\t-64.18',
  'ES\tCórdoba\t\t37.89\t-4.78\tCO',
  'ES\tSan Sebastián\tDonostia / San Sebastián\t43.31\t-1.97\tSS',
  'BE\tBruselas\tBruxelles|Brussel\t50.85\t4.35',
  'US\tPortland\t\t45.52\t-122.68\t\tOregon',
  'US\tPortland\t\t43.66\t-70.26\t\tMaine',
  'FR\tSaint-Tropez\t\t43.27\t6.64',
  'FR\tVictoria\t\t1.00\t2.00',
  'ES\tVic\t\t41.93\t2.25\tB',
  'NI\tGranada\t\t11.93\t-85.96',
  'IT\tVenecia\tComune di Venezia\t45.44\t12.33',
].join('\n'))

const nameOf = (found: Destination) => ('city' in found ? `${found.city.name} ${found.city.country}` : found.country.name)
const search = (text: string) => searchDestinations(CITIES, text).map(nameOf)

test('reads each column', () => {
  expect(CITIES[3]).toStrictEqual({
    city: { name: 'San Sebastián', country: 'ES', location: { lat: 43.31, lng: -1.97 }, province: 'ES-SS' },
    keys: ['san sebastian', 'donostia san sebastian'],
  })
  expect(CITIES[4].keys).toEqual(['bruselas', 'bruxelles', 'brussel'])
  expect(CITIES[5]).toStrictEqual({
    city: { name: 'Portland', country: 'US', location: { lat: 45.52, lng: -122.68 } }, region: 'Oregon', keys: ['portland'],
  })
})

test('finds nothing without a text', () => {
  expect([search(''), search('  '), search('-')]).toEqual([[], [], []])
})

test.each([
  ['cordoba', ['Córdoba AR', 'Córdoba ES']],
  ['CÓRD', ['Córdoba AR', 'Córdoba ES']],
  ['donostia', ['San Sebastián ES']],
  ['seb san', ['San Sebastián ES']],
  ['brussel', ['Bruselas BE']],
  ['bruxelles', ['Bruselas BE']],
  ['brux', ['Bruselas BE']],
  ['venezia', ['Venecia IT']],
  ['saint tropez', ['Saint-Tropez FR']],
  // Only the beginning of the words.
  ['ropez', []],
  ['san xx', []],
])('searching "%s" finds %j', (text, expected) => {
  expect(search(text)).toEqual(expected)
})

test('the exact name goes first, then those that start with it, and the countries before the cities', () => {
  expect(search('vic')).toEqual(['Vic ES', 'Victoria FR', 'San Vicente y las Granadinas'])
  expect(search('granada')).toEqual(['Granada', 'Granada NI'])
  expect(search('san').slice(0, 3)).toEqual(['San Bartolomé', 'San Cristóbal y Nieves', 'San Marino'])
  expect(search('sal')).toEqual(['El Salvador', 'Islas Salomón'])
})

test('shows at most 20 results', () => {
  const many = parseCities(Array.from({ length: 30 }, (_, i) => `ES\tPueblo ${String(i)}\t\t1\t1\tM`).join('\n'))

  expect(searchDestinations(many, 'pueblo')).toHaveLength(20)
})

test('can look only for cities', () => {
  expect(searchDestinations(CITIES, 'granada', []).map(describeDestination)).toEqual(['Ciudad · Nicaragua'])
})

test('writes what each result is', () => {
  expect(searchDestinations(CITIES, 'granada').map(describeDestination)).toEqual(['País', 'Ciudad · Nicaragua'])
  expect(searchDestinations(CITIES, 'portland').map(describeDestination))
    .toEqual(['Ciudad · Oregon, Estados Unidos', 'Ciudad · Maine, Estados Unidos'])
  expect(searchDestinations([], 'gibraltar').map(describeDestination)).toEqual(['Territorio'])
})

test('leaves out of the Internet only the towns that are already in the results', () => {
  const venice = { name: 'Comune di Venezia', address: 'Italia', location: { lat: 45.43, lng: 12.33 }, country: 'IT', isTown: true as const }
  const others = [
    { ...venice, name: 'Mestre' },
    { ...venice, country: 'US' },
    { ...venice, location: { lat: 44, lng: 12.33 } },
    { ...venice, isTown: undefined },
  ]
  const found = [venice, ...others]

  expect(withoutListed(found, CITIES, searchDestinations(CITIES, 'venecia'))).toEqual(others)
  // It is in the list, but it is not seen.
  expect(withoutListed(found, CITIES, searchDestinations(CITIES, 'italia'))).toEqual(found)
})
