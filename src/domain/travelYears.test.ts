import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { sampleTrip, tripDataArbitrary } from '../../tests/fixtures/trips'
import { visitedCountries } from './travelStats'
import { countCodes, countriesUntil, describeUndated, travelYears } from './travelYears'
import type { Mark } from './trip'

const mark = (id: string): Mark => ({ id, state: 'visited', updatedAt: 1 })
const trip = (countries: string[], start?: string, end = start) => (
  sampleTrip({ countries, ...(start && end && { dates: { start, end } }) })
)

test('each country is new in the year of its first trip', () => {
  const years = travelYears([
    trip(['IT', 'FR'], '2025-10-05', '2025-10-10'),
    trip(['IT'], '2018'),
    // It started in 2019, although it ended the year after.
    trip(['JP'], '2019-12-30', '2020-01-02'),
    trip(['FR', 'MX']),
    trip(['IT'], '2026-01'),
  ], [mark('PT'), mark('JP')])

  expect(years).toMatchObject({ first: 2018, last: 2026, undated: ['MX', 'PT'] })
  if (!years) throw new Error('There are years')
  expect(countriesUntil(years, 2018)).toEqual({ added: ['IT'], before: [] })
  expect(countriesUntil(years, 2019)).toEqual({ added: ['JP'], before: ['IT'] })
  expect(countriesUntil(years, 2022)).toEqual({ added: [], before: ['IT', 'JP'] })
  expect(countriesUntil(years, 2026)).toEqual({ added: [], before: ['IT', 'FR', 'JP'] })
})

test('without dates there are no years', () => {
  expect(travelYears([], [mark('PT')])).toBeUndefined()
  expect(travelYears([trip(['IT'])], [])).toBeUndefined()
})

test('counts the countries and the territories apart', () => {
  expect(countCodes([])).toBe('0 países')
  expect(countCodes(['IT'])).toBe('1 país')
  expect(countCodes(['IT', 'GL'])).toBe('1 país y 1 territorio')
  expect(countCodes(['GL', 'XK'])).toBe('0 países y 2 territorios')
})

test.each([
  [[], ''],
  [['MX'], 'México no sale porque no tiene fecha.'],
  [['MX', 'PE', 'GL'], 'México, Perú y Groenlandia no salen porque no tienen fecha.'],
  [['MX', 'PE', 'GL', 'CL'], '3 países y 1 territorio no salen porque no tienen fecha.'],
])('explains which countries are not on the map: %j', (codes, text) => {
  expect(describeUndated(codes)).toBe(text)
})

test('in the last year every country is there once, or it has no date', () => fc.assert(
  fc.property(fc.array(tripDataArbitrary, { maxLength: 8 }), (data) => {
    const trips = data.map((fields) => sampleTrip(fields))
    const years = travelYears(trips, [])
    fc.pre(years !== undefined)
    const { added, before } = countriesUntil(years, years.last)

    expect([...added, ...before, ...years.undated].sort()).toEqual([...visitedCountries(trips, [])].sort())
    // Those of a year are the ones already there in the next one.
    for (let year = years.first; year < years.last; year += 1) {
      const now = countriesUntil(years, year)
      expect([...now.added, ...now.before].sort()).toEqual(countriesUntil(years, year + 1).before.sort())
    }
  }),
))
