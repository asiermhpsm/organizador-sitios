import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { placeDataArbitrary, samplePlace } from '../../tests/fixtures/places'
import { INITIAL_CATEGORIES } from './category'
import { availableOptions, countFilters, filterPlaces, knownCuisines, NO_FILTERS, type Filters } from './filters'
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

const available = (places: Partial<Place>[], filters: Partial<Filters> = {}) =>
  availableOptions(places.map(samplePlace), INITIAL_CATEGORIES, { ...NO_FILTERS, ...filters }, DAY)

const OFFERED: Partial<Place>[] = [
  { categoryId: 'restaurant', cuisine: 'Japonesa', price: 1, tags: ['ramen', 'terraza'] },
  { categoryId: 'restaurant', cuisine: 'Griega', price: 3, tags: ['romántico'] },
  { categoryId: 'bar', tags: ['terraza', 'cerveza'] },
  { categoryId: 'route', routeKm: 8, routeDifficulty: 'hard', tags: ['bosque'] },
  { categoryId: 'route', routeDifficulty: 'easy', visited: true },
]

test('without filters, offers what any place has', () => {
  expect(available(OFFERED)).toEqual({
    cuisines: ['Griega', 'Japonesa'],
    tags: ['terraza', 'bosque', 'cerveza', 'ramen', 'romántico'],
    routeDifficulties: ['easy', 'hard'],
    routeKm: true,
  })
  expect(available([])).toEqual({ cuisines: [], tags: [], routeDifficulties: [], routeKm: false })
})

test.each<[string, Partial<Filters>, Partial<ReturnType<typeof availableOptions>>]>([
  ['a category', { categories: ['bar'] }, { cuisines: [], tags: ['cerveza', 'terraza'], routeDifficulties: [], routeKm: false }],
  ['two categories', { categories: ['bar', 'route'] }, { tags: ['bosque', 'cerveza', 'terraza'], routeKm: true }],
  ['a price, also with the places without it', { prices: [1] }, { cuisines: ['Japonesa'], tags: ['terraza', 'bosque', 'cerveza', 'ramen'] }],
  ['a category and a price', { categories: ['restaurant'], prices: [3] }, { cuisines: ['Griega'], tags: ['romántico'] }],
  ['a cuisine', { cuisines: ['Griega'] }, { cuisines: ['Griega', 'Japonesa'], tags: ['romántico'], routeDifficulties: [] }],
  ['a tag, which does not reduce the tags', { tags: ['ramen'] }, { cuisines: ['Japonesa'], tags: ['terraza', 'bosque', 'cerveza', 'ramen', 'romántico'] }],
  ['the visited ones', { visited: true }, { tags: [], routeDifficulties: ['easy'], routeKm: false }],
  ['a difficulty, which does not reduce the difficulties', { routeDifficulties: ['hard'] }, { tags: ['bosque'], routeDifficulties: ['easy', 'hard'] }],
])('with %s, offers what the rest have', (_name, filters, expected) => {
  expect(available(OFFERED, filters)).toMatchObject(expected)
})

test('keeps offering what is chosen, although no place has it', () => {
  expect(available(OFFERED, {
    categories: ['bar'], tags: ['ramen'], cuisines: ['Japonesa'], routeDifficulties: ['moderate'], maxRouteKm: 5,
  })).toEqual({ cuisines: ['Japonesa'], tags: ['ramen'], routeDifficulties: ['moderate'], routeKm: true })
})

test('a chosen cuisine is offered once and as it was chosen, although the places left write it differently', () => {
  const places = [{ cuisine: 'Japonesa', price: 3 }, { cuisine: 'japonésa', price: 1 }] as const

  expect(available([...places], { prices: [1], cuisines: ['Japonesa'] }).cuisines).toEqual(['Japonesa'])
})

test('any tag or cuisine that is offered, and was not chosen, finds some place', () =>
  fc.assert(fc.property(placesArbitrary, filtersArbitrary, (places, filters) => {
    const { tags, cuisines } = availableOptions(places, INITIAL_CATEGORIES, filters, DAY)
    const found = (chosen: Partial<Filters>) => {
      const { matching, unknown } = filter(places, { ...filters, ...chosen })
      return matching.length + unknown.length
    }
    for (const tag of tags) if (!filters.tags.includes(tag)) expect(found({ tags: [tag] })).toBeGreaterThan(0)
    for (const cuisine of cuisines) if (!filters.cuisines.includes(cuisine)) expect(found({ cuisines: [cuisine] })).toBeGreaterThan(0)
  })))
