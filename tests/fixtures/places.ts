import * as fc from 'fast-check'
import { toLocationFields, type Place, type PlaceData } from '../../src/domain/place'

let created = 0

/** Invented place with only the required fields, plus those given. */
export function samplePlace(fields: Partial<Place> = {}): Place {
  created += 1
  return {
    id: `place-${String(created)}`,
    name: 'Sitio',
    categoryId: 'other',
    tags: [],
    visited: false,
    createdAt: 1,
    updatedAt: 1,
    ...fields,
  }
}

/** Invented place with every field filled. */
export const FULL_PLACE: PlaceData = {
  name: 'Mercadillo del Río',
  categoryId: 'market',
  tags: ['navidad'],
  visited: true,
  location: { lat: 40.41, lng: -3.7 },
  price: 2,
  rating: 4,
  setting: 'outdoor',
  needsBooking: false,
  cuisine: 'Española',
  routeKm: 9.5,
  routeDifficulty: 'moderate',
  dates: { start: '2026-12-01', end: '2027-01-06', yearly: true },
  website: 'https://mercadillo.example/puestos',
  notes: 'Llevar efectivo\nIr pronto',
}

const text = fc.string({ minLength: 1 }).map((value) => value.trim()).filter(Boolean)
const day = fc
  .date({ min: new Date('2000-01-01'), max: new Date('2099-12-31'), noInvalidDate: true })
  .map((date) => date.toISOString().slice(0, 10))
const degrees = (limit: number) => fc.integer({ min: -limit * 1e6, max: limit * 1e6 }).map((n) => n / 1e6 + 0)

/** The locations of a place: none, one or several, but never the same one twice. */
const locationsArbitrary = fc.uniqueArray(
  fc.record(
    { lat: degrees(90), lng: degrees(180), label: text },
    { requiredKeys: ['lat', 'lng'], noNullPrototype: true },
  ),
  { maxLength: 4, selector: ({ lat, lng }) => `${String(lat)}, ${String(lng)}` },
)

/** Any valid place, with any combination of optional fields. */
export const placeDataArbitrary: fc.Arbitrary<PlaceData> = fc.tuple(fc.record(
  {
    name: text,
    categoryId: fc.constantFrom('cafe', 'route', 'other'),
    tags: fc.array(text),
    visited: fc.boolean(),
    price: fc.constantFrom(1 as const, 2 as const, 3 as const, 4 as const),
    rating: fc.constantFrom(1 as const, 2 as const, 3 as const, 4 as const, 5 as const),
    setting: fc.constantFrom('indoor' as const, 'outdoor' as const),
    needsBooking: fc.boolean(),
    cuisine: text,
    routeKm: fc.integer({ min: 1, max: 999999 }).map((n) => n / 100),
    routeDifficulty: fc.constantFrom('easy' as const, 'moderate' as const, 'hard' as const),
    dates: fc.oneof(
      fc.record({ start: day, yearly: fc.constant(false) }, { noNullPrototype: true }),
      fc.record({ end: day, yearly: fc.constant(false) }, { noNullPrototype: true }),
      fc.record({ start: day, end: day, yearly: fc.constant(true) }, { noNullPrototype: true }),
      fc.tuple(day, day).map((days) => {
        const [start, end] = days.sort()
        return { start, end, yearly: false }
      }),
    ),
    website: fc.webUrl().map((url) => new URL(url).href),
    notes: text,
  },
  { requiredKeys: ['name', 'categoryId', 'tags', 'visited'], noNullPrototype: true },
), locationsArbitrary).map(([data, locations]) => ({ ...data, ...toLocationFields(locations) }))
