import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { FLORENCE, GRANADA, ROME, sampleTrip, TOKYO, tripDataArbitrary, WATERFALL } from '../../tests/fixtures/trips'
import { COUNTRIES } from './countries'
import { fixedCountries, summarizeTravels, visitedCountries, visitsTo, wantedCountries } from './travelStats'
import type { Mark } from './trip'

const mark = (id: string, state: Mark['state'] = 'visited'): Mark => ({ id, state, updatedAt: 1 })

test('a country is visited in a trip or by hand, and once', () => {
  const trips = [sampleTrip({ cities: [ROME] }), sampleTrip({ countries: ['IT', 'FR'] })]

  expect([...visitedCountries(trips, [mark('IT'), mark('PT'), mark('JP', 'wanted'), mark('XX')])]).toEqual(['IT', 'FR', 'PT'])
})

test('Spain has been visited if any of its provinces has', () => {
  expect([...visitedCountries([], [mark('ES-M'), mark('ES-CE')])]).toEqual(['ES'])
  expect([...visitedCountries([], [mark('ES-M', 'wanted')])]).toEqual([])
})

test('a mark does not change the countries of the trips, nor Spain while it has provinces', () => {
  const trips = [sampleTrip({ cities: [ROME] })]

  expect([...fixedCountries(trips, [mark('PT'), mark('ES')])]).toEqual(['IT'])
  expect([...fixedCountries(trips, [mark('PT'), mark('ES-M')])]).toEqual(['IT', 'ES'])
})

test('the user does not want to go to a country any more once it is visited', () => {
  const marks = [mark('IT', 'wanted'), mark('PE', 'wanted'), mark('PT'), mark('ES', 'wanted'), mark('ES-B', 'wanted')]

  expect([...wantedCountries([], marks)]).toEqual(['IT', 'PE', 'ES'])
  expect([...wantedCountries([sampleTrip({ cities: [ROME] })], [...marks, mark('ES-M')])]).toEqual(['PE'])
})

test('the places that are not towns count apart, once each, and their countries as any other', () => {
  const trips = [sampleTrip({ cities: [ROME, WATERFALL] }), sampleTrip({ cities: [WATERFALL, { ...WATERFALL, name: 'Parque' }] })]

  expect(summarizeTravels(trips, [])).toMatchObject({ countries: 1, cities: 1, otherPlaces: 2, trips: 2 })
  expect(visitsTo('IT', trips).cities.map(({ name }) => name)).toEqual(['Roma', 'Cascada Inventada', 'Parque'])
})

test('works out every figure', () => {
  const trips = [
    sampleTrip({ cities: [ROME, FLORENCE], dates: { start: '2025-10-05', end: '2025-10-10' } }),
    sampleTrip({ cities: [ROME, TOKYO], dates: { start: '2024-01-01', end: '2024-01-01' } }),
    sampleTrip({ cities: [GRANADA], dates: { start: '2023-05', end: '2023-05' } }),
    sampleTrip({ countries: ['GL'] }),
  ]

  expect(summarizeTravels(trips, [mark('FR'), mark('GI')])).toEqual({
    countries: 4,
    percentage: 2,
    territories: 2,
    // Greenland is in North America, although it is not one of its countries.
    continentCount: 3,
    continents: [
      { name: 'Europa', visited: 3, total: 45 },
      { name: 'Asia', visited: 1, total: 46 },
      { name: 'América del Norte', visited: 0, total: 23 },
      { name: 'América del Sur', visited: 0, total: 12 },
      { name: 'África', visited: 0, total: 54 },
      { name: 'Oceanía', visited: 0, total: 15 },
    ],
    cities: 4,
    otherPlaces: 0,
    trips: 4,
    days: 7,
    exactTrips: 2,
  })
})

test('without trips, everything is zero', () => {
  expect(summarizeTravels([], [])).toMatchObject({
    countries: 0, percentage: 0, territories: 0, continentCount: 0, cities: 0, trips: 0, days: 0, exactTrips: 0,
  })
})

test('the Antarctica is only there once visited', () => {
  expect(summarizeTravels([], [mark('AQ')]).continents.at(-1)).toEqual({ name: 'Antártida', visited: 0, total: 0 })
  expect(summarizeTravels([], [mark('AQ')]).continentCount).toBe(1)
})

test('two cities with the same name in a country are two', () => {
  const portland = (lat: number) => ({ name: 'Portland', country: 'US', location: { lat, lng: -70 } })

  expect(summarizeTravels([sampleTrip({ cities: [portland(45), portland(43), portland(45)] })], []).cities).toBe(2)
})

test('the continents add up to the total, and no country is counted twice', () => fc.assert(
  fc.property(fc.array(tripDataArbitrary, { maxLength: 8 }), fc.array(fc.constantFrom(...COUNTRIES)), (data, marked) => {
    const trips = data.map((trip) => sampleTrip(trip))
    const stats = summarizeTravels(trips, marked.map(({ code }) => mark(code)))
    const visited = visitedCountries(trips, marked.map(({ code }) => mark(code)))

    expect(stats.continents.reduce((sum, continent) => sum + continent.visited, 0)).toBe(stats.countries)
    expect(stats.countries + stats.territories).toBe(visited.size)
    expect(stats.countries).toBeLessThanOrEqual(195)
    expect(summarizeTravels([...trips, ...trips], []).countries).toBe(summarizeTravels(trips, []).countries)
  }),
))

test('tells what was done in a country', () => {
  const trips = [
    sampleTrip({ cities: [ROME, TOKYO], dates: { start: '2025-12-28', end: '2026-01-03' } }),
    sampleTrip({ cities: [FLORENCE, ROME], dates: { start: '2018', end: '2018' } }),
    sampleTrip({ countries: ['IT', 'FR'], dates: { start: '2020-02', end: '2020-02' } }),
    sampleTrip({ countries: ['IT', 'FR'] }),
    sampleTrip({ countries: ['FR'], dates: { start: '2001', end: '2001' } }),
  ]

  expect(visitsTo('IT', trips)).toEqual({ trips: trips.slice(0, 4), cities: [ROME, FLORENCE], first: '2018', last: '2026-01-03' })
  expect(visitsTo('PT', trips)).toEqual({ trips: [], cities: [], first: undefined, last: undefined })
})
