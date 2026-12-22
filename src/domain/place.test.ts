import { expect, test } from 'vitest'
import { samplePlace } from '../../tests/fixtures/places'
import { sortByName } from './place'

test('sorts by name ignoring accents and capitals, without changing the original', () => {
  const places = ['Zeta', 'árbol', 'Bar 10', 'bar 9', 'Ñu', 'Nube'].map((name) => samplePlace({ name }))
  const original = [...places]

  expect(sortByName(places).map(({ name }) => name)).toEqual(['árbol', 'bar 9', 'Bar 10', 'Nube', 'Ñu', 'Zeta'])
  expect(places).toEqual(original)
})
