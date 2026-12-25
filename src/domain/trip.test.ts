import { expect, test } from 'vitest'
import { FLORENCE, GRANADA, ROME, sampleTrip, TOKYO, WATERFALL } from '../../tests/fixtures/trips'
import {
  describeCities, describeCountries, groupByYear, isSameCity, searchTrips, sortTrips, tripFlags, tripTitle,
} from './trip'

const at = (start: string, createdAt = 1) => sampleTrip({ name: `${start} ${String(createdAt)}`, dates: { start, end: start }, createdAt })

test('a trip is called as its cities, or as its countries, unless it has a name', () => {
  expect(tripTitle(sampleTrip({ cities: [ROME, FLORENCE] }))).toBe('Roma y Florencia')
  expect(tripTitle(sampleTrip({ countries: ['NL', 'BE'] }))).toBe('Países Bajos y Bélgica')
  expect(tripTitle(sampleTrip({ cities: [ROME], name: 'Luna de miel' }))).toBe('Luna de miel')
})

test('a trip without a name and with many cities only says the first one', () => {
  expect(tripTitle(sampleTrip({ cities: [ROME, FLORENCE, TOKYO] }))).toBe('Roma y 2 ciudades más')
  expect(tripTitle(sampleTrip({ cities: [TOKYO, ROME, FLORENCE, GRANADA] }))).toBe('Tokio y 3 ciudades más')
  expect(tripTitle(sampleTrip({ cities: [ROME, FLORENCE, TOKYO], name: 'Vuelta al mundo' }))).toBe('Vuelta al mundo')
})

test('a trip without a name says whether there are other places among those that it does not write', () => {
  expect(tripTitle(sampleTrip({ cities: [ROME, WATERFALL] }))).toBe('Roma y Cascada Inventada')
  expect(tripTitle(sampleTrip({ cities: [ROME, FLORENCE, WATERFALL] }))).toBe('Roma y 2 lugares más')
  expect(tripTitle(sampleTrip({ cities: [WATERFALL, ROME, FLORENCE] }))).toBe('Cascada Inventada y 2 ciudades más')
})

test('writes all the cities', () => {
  expect(describeCities(sampleTrip({ cities: [ROME, FLORENCE, TOKYO] }))).toBe('Roma, Florencia y Tokio')
  expect(describeCities(sampleTrip())).toBe('')
})

test('has the flag of each country, in the same order', () => {
  expect(tripFlags(sampleTrip({ cities: [TOKYO, ROME, FLORENCE] }))).toBe('🇯🇵🇮🇹')
  expect(tripFlags(sampleTrip({ countries: ['PT'] }))).toBe('🇵🇹')
})

test('writes the countries', () => {
  expect(describeCountries(sampleTrip({ cities: [TOKYO, ROME, FLORENCE] }))).toBe('Japón e Italia')
})

test('two cities are the same with the same name, country and position', () => {
  expect(isSameCity(ROME, structuredClone(ROME))).toBe(true)
  expect(isSameCity(ROME, { ...ROME, name: 'Rom' })).toBe(false)
  expect(isSameCity(ROME, { ...ROME, country: 'US' })).toBe(false)
  expect(isSameCity(ROME, { ...ROME, location: { lat: 1, lng: ROME.location.lng } })).toBe(false)
  expect(isSameCity(ROME, { ...ROME, location: { lat: ROME.location.lat, lng: 1 } })).toBe(false)
})

test('sorts from the latest to the oldest, with the less precise dates after the others', () => {
  const sorted = [
    at('2026-04-10'), at('2025-10-20'), at('2025-10-05', 2), at('2025-10-05', 1), at('2025-10'), at('2025-03'), at('2025'),
    at('2024-12-31'), sampleTrip({ name: 'later', createdAt: 5 }), sampleTrip({ name: 'earlier', createdAt: 4 }),
  ]
  const mixed = [7, 9, 2, 6, 0, 3, 8, 5, 1, 4].map((i) => sorted[i])
  const before = [...mixed]

  expect(sortTrips(mixed).map(({ name }) => name)).toEqual(sorted.map(({ name }) => name))
  expect(mixed).toEqual(before)
})

test('groups by the year in which they started, and those without a date together', () => {
  const trips = [
    sampleTrip({ dates: { start: '2025-12-28', end: '2026-01-03' } }), at('2025'), at('2024-05'), sampleTrip(), sampleTrip(),
  ]

  expect(groupByYear(trips)).toEqual([
    { year: '2025', trips: trips.slice(0, 2) }, { year: '2024', trips: [trips[2]] }, { year: undefined, trips: trips.slice(3) },
  ])
  expect(groupByYear([])).toEqual([])
})

test.each([
  ['', ['a', 'b', 'c']], ['roma', ['a']], ['japon', ['b']], ['JAPÓN tok', ['b']], ['miel', ['c']], ['portugal', ['c']], ['roma japon', []], ['romaitalia', []],
])('searching "%s" finds %j', (query, expected) => {
  const trips = [
    sampleTrip({ id: 'a', cities: [ROME] }), sampleTrip({ id: 'b', cities: [TOKYO] }), sampleTrip({ id: 'c', name: 'Luna de miel' }),
  ]

  expect(searchTrips(trips, query).map(({ id }) => id)).toEqual(expected)
})
