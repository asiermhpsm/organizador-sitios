import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { placeDataArbitrary, samplePlace } from '../../tests/fixtures/places'
import { findSimilar } from './duplicates'
import { locationsOf, type PlaceLocation } from './place'

const HERE = { lat: 40.4, lng: -3.7 }
/** A point this far to the north: a degree of latitude is 111,195 metres. */
const metresAway = (metres: number): PlaceLocation => ({ lat: 40.4 + metres / 111_195.08, lng: -3.7 })

const found = (names: string[], written: string, locations: PlaceLocation[] = [], place = {}) =>
  findSimilar(names.map((name) => samplePlace({ name, ...place })), written, locations).map(({ place: { name } }) => name)

test.each([
  ['cafe luna', true],
  ['  CAFÉ   LUNA ', true],
  ['«Café-Luna»!', true],
  ['Luna', false],
  ['Café Lunares', false],
  ['Café Lnua', false],
  ['', false],
  ['  ', false],
])('without locations, "%s" is the same name as "Café Luna": %s', (written, same) => {
  expect(found(['Café Luna'], written)).toEqual(same ? ['Café Luna'] : [])
})

test.each(['Luna', 'Luna Café', 'Café Luna Sol', 'El Café de la Luna Llena'])(
  '"%s" is like "Café Luna" only in the same spot',
  (written) => {
    const nearby = { location: metresAway(199) }
    expect(found(['Café Luna'], written, [HERE], nearby)).toEqual(['Café Luna'])
    expect(found(['Café Luna'], written, [HERE], { location: metresAway(201) })).toEqual([])
    expect(found(['Café Luna'], written, [], nearby)).toEqual([])
    expect(found(['Café Luna'], written, [HERE])).toEqual([])
  },
)

test.each(['Bar Torre', 'Lunares', 'Café Sol'])('"%s" is not like "Café Luna" even in the same spot', (written) => {
  expect(found(['Café Luna'], written, [HERE], { location: HERE })).toEqual([])
})

test('names without letters or numbers are never compared', () => {
  expect(found(['???', '!!'], '???', [HERE], { location: HERE })).toEqual([])
  expect(found(['???'], 'Café', [HERE], { location: HERE })).toEqual([])
  expect(found(['21'], '21')).toEqual(['21'])
})

test('measures from the nearest location of each one, whichever it is', () => {
  const place = samplePlace({ name: 'Café Luna', location: metresAway(90_000), moreLocations: [metresAway(5000), metresAway(5150)] })

  const [{ distance, isBranch }] = findSimilar([place], 'Luna', [HERE, metresAway(5100)])

  expect(distance).toBeCloseTo(50, 0)
  expect(isBranch).toBe(false)
})

test.each<[string, PlaceLocation[], PlaceLocation | undefined, boolean]>([
  ['in the same spot', [HERE], metresAway(199), false],
  ['somewhere else', [HERE], metresAway(201), true],
  ['whose location is not known', [HERE], undefined, true],
  ['when nothing is known of the new one', [], HERE, false],
  ['when nothing is known of any of them', [], undefined, false],
])('offers to add the location to a place with the same name %s', (_case, locations, location, isBranch) => {
  expect(findSimilar([samplePlace({ name: 'Bar', location })], 'bar', locations)).toMatchObject([{ isBranch }])
})

test('says the distance only when it is known', () => {
  expect(findSimilar([samplePlace({ name: 'Bar' })], 'Bar', [HERE])[0]).not.toHaveProperty('distance')
  expect(findSimilar([samplePlace({ name: 'Bar', location: HERE })], 'Bar', [HERE])[0]).toHaveProperty('distance', 0)
})

test('the ones with the same name go first, then the nearest ones and at the end the rest by name', () => {
  const places = [
    samplePlace({ id: 'like', name: 'Bar Sol', location: metresAway(10) }),
    samplePlace({ id: 'lost', name: 'Sol!' }),
    samplePlace({ id: 'far', name: 'Sol', location: metresAway(9000) }),
  ]
  const ids = (list: typeof places) => findSimilar(list, 'sol', [HERE]).map(({ place }) => place.id)

  expect(ids(places)).toEqual(['far', 'lost', 'like'])
  expect(ids(places.toReversed())).toEqual(['far', 'lost', 'like'])
  // Never more than three.
  expect(ids([...places, samplePlace({ id: 'near', name: 'SOL', location: metresAway(300) })])).toEqual(['near', 'far', 'lost'])
})

test('without distances they go by name', () => {
  expect(found(['Bar?', 'Bar', 'Bar!'], 'bar')).toEqual(['Bar', 'Bar!', 'Bar?'])
})

test('looking like another one goes in both directions, and finds itself', () => fc.assert(
  fc.property(placeDataArbitrary, placeDataArbitrary, (one, other) => {
    const [a, b] = [samplePlace(one), samplePlace(other)]
    const isLike = (saved: typeof a, written: typeof a) => findSimilar([saved], written.name, locationsOf(written))

    expect(isLike(a, b).length).toBe(isLike(b, a).length)
    // A name such as "?" is not compared.
    if (/[\p{L}\p{N}]/u.test(a.name.normalize('NFD'))) expect(isLike(a, a)).toHaveLength(1)
  }),
))
