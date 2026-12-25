import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { cityArbitrary, FLORENCE, GRANADA, ROME, sampleTrip, TOKYO, tripDataArbitrary, WATERFALL } from '../../tests/fixtures/trips'
import { travelFacts } from './travelFacts'
import { isTown } from './trip'

const on = (start: string) => ({ start, end: start })
const facts = (...args: Parameters<typeof travelFacts>) => travelFacts(...args).map(({ label, value }) => [label, value])

test('works out every fact', () => {
  const trips = [
    sampleTrip({ cities: [ROME, FLORENCE], dates: { start: '2025-10-05', end: '2025-10-10' } }),
    sampleTrip({ cities: [TOKYO], dates: on('2025-04') }),
    sampleTrip({ cities: [ROME], name: 'Fin de curso', dates: on('2018-06') }),
    sampleTrip({ countries: ['FR'] }),
  ]

  expect(facts(trips, GRANADA)).toEqual([
    ['Lo más lejos de casa', 'Tokio, 11.071 km'],
    ['País con más viajes', 'Italia, 2'],
    ['Año con más viajes', '2025, 2'],
    ['Ciudad más al norte', 'Florencia'],
    ['Primer viaje apuntado', 'Fin de curso, junio de 2018'],
  ])
})

test('a place that is not a town can be the farthest, but not the northernmost city', () => {
  const north = { ...WATERFALL, location: { lat: 70, lng: 20 } }

  expect(facts([sampleTrip({ cities: [north, ROME] })], GRANADA)).toEqual([
    ['Lo más lejos de casa', 'Cascada Inventada, 3908 km'], ['Ciudad más al norte', 'Roma'],
  ])
  expect(facts([sampleTrip({ cities: [north] })])).toEqual([])
})

test('names everything that ties', () => {
  const trips = [
    sampleTrip({ countries: ['IT', 'FR'], dates: on('2019') }),
    sampleTrip({ countries: ['FR'], dates: on('2019') }),
    sampleTrip({ countries: ['IT', 'PT'], dates: on('2021') }),
    sampleTrip({ countries: ['PT'], dates: on('2021') }),
    sampleTrip({ countries: ['ES'], dates: on('2022') }),
  ]

  expect(facts(trips)).toEqual([
    ['País con más viajes', 'Italia, Francia y Portugal, 2'],
    ['Año con más viajes', '2019 y 2021, 2'],
    ['Primer viaje apuntado', '«Italia y Francia» y «Francia», 2019'],
  ])
})

test('leaves out what cannot be known', () => {
  expect(facts([])).toEqual([])
  expect(facts([], ROME)).toEqual([])
  expect(facts([sampleTrip()], ROME)).toEqual([])
  // Without a home there is no distance, and a country or a year with one trip is not the one with the most.
  expect(facts([sampleTrip({ cities: [ROME], dates: on('2020') })])).toEqual([
    ['Ciudad más al norte', 'Roma'], ['Primer viaje apuntado', 'Roma, 2020'],
  ])
  // Without leaving home, nothing is far.
  expect(facts([sampleTrip({ cities: [ROME] })], ROME)).toEqual([['Ciudad más al norte', 'Roma']])
})

test('of the trips in the same year, the one that only has the year is the first', () => {
  const trips = [sampleTrip({ countries: ['IT'], dates: on('2018-12') }), sampleTrip({ countries: ['FR'], dates: on('2018') })]

  expect(facts(trips).at(-1)).toEqual(['Primer viaje apuntado', 'Francia, 2018'])
})

test('two cities at the same distance are both the farthest', () => {
  const at = (name: string, lng: number) => ({ name, country: 'GA', location: { lat: 0, lng } })

  expect(facts([sampleTrip({ cities: [at('Este', 10), at('Oeste', -10), at('Cerca', 5)] })], at('Centro', 0))[0])
    .toEqual(['Lo más lejos de casa', 'Este y Oeste, 1112 km'])
})

test('no fact is ever empty or broken', () => fc.assert(
  fc.property(fc.array(tripDataArbitrary, { maxLength: 6 }), fc.option(cityArbitrary, { nil: undefined }), (data, home) => {
    const found = travelFacts(data.map((trip) => sampleTrip(trip)), home)

    for (const { value } of found) expect(value).not.toMatch(/undefined|NaN|Infinity/)
    expect(new Set(found.map(({ label }) => label)).size).toBe(found.length)
    expect(found.some(({ label }) => label === 'Ciudad más al norte')).toBe(data.some(({ cities }) => cities.some(isTown)))
  }),
))
