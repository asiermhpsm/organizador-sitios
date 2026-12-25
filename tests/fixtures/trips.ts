import * as fc from 'fast-check'
import { COUNTRIES } from '../../src/domain/countries'
import type { City, Trip, TripData } from '../../src/domain/trip'

export const ROME: City = { name: 'Roma', country: 'IT', location: { lat: 41.89, lng: 12.48 } }
export const FLORENCE: City = { name: 'Florencia', country: 'IT', location: { lat: 43.78, lng: 11.25 } }
export const TOKYO: City = { name: 'Tokio', country: 'JP', location: { lat: 35.69, lng: 139.69 } }
export const GRANADA: City = { name: 'Granada', country: 'ES', location: { lat: 37.19, lng: -3.61 }, province: 'ES-GR' }
/** A place that is not a town. */
export const WATERFALL: City = {
  name: 'Cascada Inventada', kind: 'place', country: 'IT', location: { lat: 42.01, lng: 13.01 },
}

let created = 0

/** Invented trip with only the required fields, plus those given. Its countries are those of its cities. */
export function sampleTrip(fields: Partial<Trip> = {}): Trip {
  created += 1
  const cities = fields.cities ?? []
  return {
    id: `trip-${String(created)}`,
    countries: cities.length > 0 ? [...new Set(cities.map(({ country }) => country))] : ['PT'],
    cities,
    createdAt: 1,
    updatedAt: 1,
    ...fields,
  }
}

const text = fc.string({ minLength: 1 }).map((value) => value.trim()).filter(Boolean)
const degrees = (limit: number) => fc.integer({ min: -limit * 100, max: limit * 100 }).map((n) => n / 100 + 0)
const day = fc
  .date({ min: new Date('1950-01-01'), max: new Date('2026-12-24'), noInvalidDate: true })
  .map((date) => date.toISOString().slice(0, 10))

const code = fc.constantFrom(...COUNTRIES.map((country) => country.code))

export const cityArbitrary: fc.Arbitrary<City> = fc.record(
  {
    name: text,
    kind: fc.constant('place' as const),
    country: code,
    location: fc.record({ lat: degrees(90), lng: degrees(180) }, { noNullPrototype: true }),
    province: fc.constantFrom('ES-M', 'ES-GR'),
  },
  { requiredKeys: ['name', 'country', 'location'], noNullPrototype: true },
)

/** Any valid trip, with any combination of optional fields and dates of any precision. */
export const tripDataArbitrary: fc.Arbitrary<TripData> = fc.record(
  {
    cities: fc.array(cityArbitrary, { maxLength: 4 }),
    others: fc.uniqueArray(code, { minLength: 1, maxLength: 4 }),
    name: text,
    dates: fc.tuple(day, day, fc.constantFrom(4, 7, 10)).map(([a, b, length]) => {
      const [start, end] = [a, b].sort().map((date) => date.slice(0, length))
      return { start, end }
    }),
    rating: fc.constantFrom(1, 2, 3, 4, 5),
    notes: text,
  },
  { requiredKeys: ['cities', 'others'], noNullPrototype: true },
).map(({ cities, others, ...optional }) => (
  { countries: [...new Set([...cities.map(({ country }) => country), ...others])], cities, ...optional }
))
