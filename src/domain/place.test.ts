import { expect, test } from 'vitest'
import { samplePlace } from '../../tests/fixtures/places'
import { locationsOf, sortByName, toLocationFields } from './place'

test('sorts by name ignoring accents and capitals, without changing the original', () => {
  const places = ['Zeta', 'árbol', 'Bar 10', 'bar 9', 'Ñu', 'Nube'].map((name) => samplePlace({ name }))
  const original = [...places]

  expect(sortByName(places).map(({ name }) => name)).toEqual(['árbol', 'bar 9', 'Bar 10', 'Nube', 'Ñu', 'Zeta'])
  expect(places).toEqual(original)
})

test('reads and writes all the locations of a place, in their order', () => {
  const [a, b, c] = [1, 2, 3].map((n) => ({ lat: n, lng: n }))

  expect(locationsOf({})).toEqual([])
  expect(locationsOf({ location: a })).toEqual([a])
  expect(locationsOf({ location: a, moreLocations: [b, c] })).toEqual([a, b, c])
  expect(toLocationFields([])).toStrictEqual({})
  expect(toLocationFields([a])).toStrictEqual({ location: a })
  expect(toLocationFields([a, b, c])).toStrictEqual({ location: a, moreLocations: [b, c] })
})
