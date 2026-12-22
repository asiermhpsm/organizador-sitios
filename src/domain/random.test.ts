import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { pickRandom } from './random'

test.each<[number, string]>([[0, 'a'], [0.33, 'a'], [0.34, 'b'], [0.99, 'c']])('with %d picks "%s"', (random, expected) => {
  expect(pickRandom(['a', 'b', 'c'], () => random)).toBe(expected)
})

test('picks nothing when there is nothing', () => {
  expect(pickRandom<string>([])).toBeUndefined()
})

test('always picks one of the elements', () => {
  return fc.assert(fc.property(fc.array(fc.integer(), { minLength: 1 }), (items) => {
    expect(items).toContain(pickRandom(items))
  }))
})
