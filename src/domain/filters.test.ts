import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { placeDataArbitrary, samplePlace } from '../../tests/fixtures/places'
import { INITIAL_CATEGORIES } from './category'
import { countFilters, filterPlaces, knownCuisines, NO_FILTERS, type Filters } from './filters'
import type { Place } from './place'

const DAY = '2026-12-22'
const filter = (places: Place[], filters: Partial<Filters>) =>
  filterPlaces(places, INITIAL_CATEGORIES, { ...NO_FILTERS, ...filters }, DAY)

/** Where a place with these fields goes. */
function classify(fields: Partial<Place>, filters: Partial<Filters>): string {
  const { matching, unknown } = filter([samplePlace(fields)], filters)
  return matching.length ? 'matching' : unknown.length ? 'unknown' : 'hidden'
}

test.each<[string, Partial<Place>, Partial<Filters>, string]>([
  ['category chosen', { categoryId: 'cafe' }, { categories: ['bar', 'cafe'] }, 'matching'],
  ['another category', { categoryId: 'shop' }, { categories: ['bar', 'cafe'] }, 'hidden'],
  ['deleted category counts as Otros', { categoryId: 'deleted' }, { categories: ['other'] }, 'matching'],

  ['visited', { visited: true }, { visited: true }, 'matching'],
  ['visited, when pending are wanted', { visited: true }, { visited: false }, 'hidden'],
  ['pending', { visited: false }, { visited: false }, 'matching'],

  ['price chosen', { price: 2 }, { prices: [1, 2] }, 'matching'],
  ['another price', { price: 3 }, { prices: [1, 2] }, 'hidden'],
  ['no price', {}, { prices: [1, 2] }, 'unknown'],

  ['rating over the minimum', { rating: 5 }, { minRating: 4 }, 'matching'],
  ['rating equal to the minimum', { rating: 4 }, { minRating: 4 }, 'matching'],
  ['rating under the minimum', { rating: 3 }, { minRating: 4 }, 'hidden'],
  ['no rating', {}, { minRating: 1 }, 'unknown'],

  ['setting chosen', { setting: 'indoor' }, { setting: 'indoor' }, 'matching'],
  ['the other setting', { setting: 'outdoor' }, { setting: 'indoor' }, 'hidden'],
  ['no setting', {}, { setting: 'indoor' }, 'unknown'],

  ['without booking', { needsBooking: false }, { needsBooking: false }, 'matching'],
  ['with booking, when none is wanted', { needsBooking: true }, { needsBooking: false }, 'hidden'],
  ['unknown booking', {}, { needsBooking: false }, 'unknown'],

  ['open today', { dates: { start: DAY, yearly: false } }, { availableNow: true }, 'matching'],
  ['already finished', { dates: { end: '2026-12-21', yearly: false } }, { availableNow: true }, 'hidden'],
  ['without dates, always available', {}, { availableNow: true }, 'matching'],

  ['one of the tags chosen', { tags: ['golf', 'otoño'] }, { tags: ['otoño', 'ramen'] }, 'matching'],
  ['other tags', { tags: ['golf'] }, { tags: ['otoño'] }, 'hidden'],
  ['no tags', {}, { tags: ['otoño'] }, 'unknown'],

  ['cuisine written differently', { cuisine: 'japonésa ' }, { cuisines: ['Italiana', 'Japonesa'] }, 'matching'],
  ['another cuisine', { categoryId: 'restaurant', cuisine: 'Griega' }, { cuisines: ['Japonesa'] }, 'hidden'],
  ['restaurant without cuisine', { categoryId: 'restaurant' }, { cuisines: ['Japonesa'] }, 'unknown'],
  ['museum, which has no cuisine', { categoryId: 'culture' }, { cuisines: ['Japonesa'] }, 'hidden'],

  ['difficulty chosen', { routeDifficulty: 'easy' }, { routeDifficulties: ['easy', 'moderate'] }, 'matching'],
  ['another difficulty', { categoryId: 'route', routeDifficulty: 'hard' }, { routeDifficulties: ['easy'] }, 'hidden'],
  ['route without difficulty', { categoryId: 'route' }, { routeDifficulties: ['easy'] }, 'unknown'],
  ['café, which has no difficulty', { categoryId: 'cafe' }, { routeDifficulties: ['easy'] }, 'hidden'],

  ['route of the maximum length', { routeKm: 10 }, { maxRouteKm: 10 }, 'matching'],
  ['longer route', { categoryId: 'route', routeKm: 10.1 }, { maxRouteKm: 10 }, 'hidden'],
  ['route without length', { categoryId: 'route' }, { maxRouteKm: 10 }, 'unknown'],
  ['café, which has no length', { categoryId: 'cafe' }, { maxRouteKm: 10 }, 'hidden'],

  ['meets both', { price: 1, rating: 5 }, { prices: [1], minRating: 4 }, 'matching'],
  ['meets one and lacks the other', { price: 1 }, { prices: [1], minRating: 4 }, 'unknown'],
  ['fails one and lacks the other', { price: 2 }, { prices: [1], minRating: 4 }, 'hidden'],
  ['fails one and meets the other', { price: 2, rating: 5 }, { prices: [1], minRating: 4 }, 'hidden'],
])('%s: %o with %o is %s', (_name, fields, filters, expected) => {
  expect(classify(fields, filters)).toBe(expected)
})

const list = <T>(...values: T[]) => fc.uniqueArray(fc.constantFrom(...values))
const filtersArbitrary: fc.Arbitrary<Filters> = fc.record({
  categories: list('cafe', 'route', 'other'),
  prices: list<1 | 2 | 3 | 4>(1, 2, 3, 4),
  cuisines: list('Japonesa', 'Italiana'),
  routeDifficulties: list<'easy' | 'moderate' | 'hard'>('easy', 'moderate', 'hard'),
  tags: list('otoño', 'golf'),
  visited: fc.boolean(),
  minRating: fc.constantFrom(1 as const, 3 as const, 5 as const),
  setting: fc.constantFrom('indoor' as const, 'outdoor' as const),
  needsBooking: fc.boolean(),
  maxRouteKm: fc.constantFrom(5, 10, 20),
  availableNow: fc.constant(true as const),
}, { requiredKeys: ['categories', 'prices', 'cuisines', 'routeDifficulties', 'tags'] })
const placesArbitrary = fc.array(placeDataArbitrary.map((data) => samplePlace(data)))

test('without filters every place matches, in the same order', () =>
  fc.assert(fc.property(placesArbitrary, (places) => {
    expect(filter(places, {})).toEqual({ matching: places, unknown: [] })
  })))

test('no place is in both groups, and both keep the order', () =>
  fc.assert(fc.property(placesArbitrary, filtersArbitrary, (places, filters) => {
    const { matching, unknown } = filter(places, filters)
    expect(matching.filter((place) => unknown.includes(place))).toEqual([])
    expect(matching).toEqual(places.filter((place) => matching.includes(place)))
    expect(unknown).toEqual(places.filter((place) => unknown.includes(place)))
  })))

test('adding a filter never adds matches, and never shows a hidden place', () =>
  fc.assert(fc.property(placesArbitrary, filtersArbitrary, fc.constantFrom(...Object.keys(NO_FILTERS), 'visited', 'minRating'), (places, filters, key) => {
    const fewer = filter(places, { ...filters, [key]: NO_FILTERS[key as keyof Filters] })
    const more = filter(places, filters)
    expect(fewer.matching).toEqual(expect.arrayContaining(more.matching))
    expect([...fewer.matching, ...fewer.unknown]).toEqual(expect.arrayContaining([...more.matching, ...more.unknown]))
  })))

test('combining filters gives the places that meet each one alone', () =>
  fc.assert(fc.property(placesArbitrary, filtersArbitrary, (places, filters) => {
    const alone = (Object.keys(filters) as (keyof Filters)[]).map((key) => filter(places, { [key]: filters[key] }).matching)
    expect(filter(places, filters).matching).toEqual(places.filter((place) => alone.every((group) => group.includes(place))))
  })))

test('counts every chosen option', () => {
  expect(countFilters(NO_FILTERS)).toBe(0)
  expect(countFilters({ ...NO_FILTERS, visited: undefined })).toBe(0)
  expect(countFilters({ ...NO_FILTERS, categories: ['bar', 'cafe'], visited: false, availableNow: true })).toBe(4)
})

test('lists each cuisine once, in alphabetical order', () => {
  const places = ['Japonesa', undefined, 'Árabe', 'japonesa', 'Italiana'].map((cuisine) => samplePlace({ cuisine }))

  expect(knownCuisines(places)).toEqual(['Árabe', 'Italiana', 'Japonesa'])
})
