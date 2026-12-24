import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { ideaDataArbitrary, sampleIdea } from '../../tests/fixtures/ideas'
import { samplePlace } from '../../tests/fixtures/places'
import { INITIAL_CATEGORIES } from './category'
import { NO_FILTERS, type Filters } from './filters'
import { describeSpot, ideasAmongPlaces, isIdea } from './spot'

const location = { lat: 40, lng: -3 }
const TO_BUY = sampleIdea({ location })
const BOUGHT = sampleIdea({ location, bought: true })
const ONLINE = sampleIdea()

test('tells ideas from places', () => {
  expect([sampleIdea(), samplePlace()].map(isIdea)).toEqual([true, false])
})

test.each<[string, Partial<Filters>, object[]]>([
  ['no filters', {}, [TO_BUY, BOUGHT]],
  ['pending', { visited: false }, [TO_BUY]],
  ['visited', { visited: true }, []],
  ['a category', { categories: ['cafe'] }, []],
  ['a price', { prices: [1] }, []],
  ['available now', { availableNow: true }, []],
  ['pending and another one', { visited: false, needsBooking: false }, []],
  ['a removed filter', { visited: undefined }, [TO_BUY, BOUGHT]],
])('the ideas that go with the places with %s', (_case, filters, expected) => {
  expect(ideasAmongPlaces([TO_BUY, BOUGHT, ONLINE], { ...NO_FILTERS, ...filters })).toEqual(expected)
})

test('an idea without a location never goes with the places', () => fc.assert(
  fc.property(fc.array(ideaDataArbitrary), fc.constantFrom(undefined, false, true), (data, visited) => {
    const shown = ideasAmongPlaces(data.map((idea) => sampleIdea(idea)), { ...NO_FILTERS, visited })

    expect(shown.every((idea) => idea.location)).toBe(true)
  }),
))

test.each([
  [samplePlace({ categoryId: 'cafe', price: 1, rating: 4 }),
    { kind: 'Café', details: ['€', '★ 4'], state: 'Pendiente', done: false }],
  [samplePlace({ rating: 4, location: { lat: 1, lng: 1 }, moreLocations: [{ lat: 2, lng: 2 }, { lat: 3, lng: 3 }] }),
    { kind: 'Otros', details: ['★ 4', '3 ubicaciones'], state: 'Pendiente', done: false }],
  [samplePlace({ location: { lat: 1, lng: 1 } }), { kind: 'Otros', details: [], state: 'Pendiente', done: false }],
  [samplePlace({ categoryId: 'deleted', visited: true }), { kind: 'Otros', details: [], state: 'Visitado', done: true }],
  [sampleIdea({ recipients: ['Ana', 'Luis'], price: 0 }),
    { kind: 'Idea', details: ['Para Ana, Luis', '0 €'], state: 'Por comprar', done: false }],
  [sampleIdea({ bought: true }), { kind: 'Idea', details: [], state: 'Comprada', done: true }],
])('summarises what is known (%#)', (spot, expected) => {
  expect(describeSpot(spot, INITIAL_CATEGORIES)).toEqual(expected)
})
