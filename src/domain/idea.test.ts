import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { FULL_IDEA, ideaDataArbitrary, sampleIdea } from '../../tests/fixtures/ideas'
import { searchIdeas, sortIdeas } from './idea'

test('puts the ones to buy first and, in each group, the latest ones', () => {
  const ideas = [
    sampleIdea({ name: 'A', bought: true, createdAt: 9 }), sampleIdea({ name: 'B', createdAt: 1 }),
    sampleIdea({ name: 'C', bought: true, createdAt: 10 }), sampleIdea({ name: 'D', createdAt: 2 }),
  ]

  expect(sortIdeas(ideas).map(({ name }) => name)).toEqual(['D', 'B', 'C', 'A'])
  expect(ideas.map(({ name }) => name)).toEqual(['A', 'B', 'C', 'D'])
})

test.each([
  ['', true], ['aperturas', true], ['LIBRO', true], ['luis', true], ['cumpleanos', true], ['peon', true],
  ['peón marta libro', true], ['navidad', false], ['libro ana', false],
  // Two fields are not a single word.
  ['aperturasmarta', false], ['luiscumpleaños', false],
  // The notes and the website are not searched.
  ['dedicatoria', false], ['example', false],
])('searching "%s" finds it: %s', (query, found) => {
  expect(searchIdeas([sampleIdea(FULL_IDEA)], query)).toHaveLength(found ? 1 : 0)
})

test('an idea without a shop is not found by the word that would fill its place', () => {
  expect(searchIdeas([sampleIdea()], 'undefined')).toEqual([])
})

test('finds any idea by its own name, and more words never find more ideas', () => fc.assert(
  fc.property(fc.array(ideaDataArbitrary, { minLength: 1 }), fc.string(), (data, word) => {
    const ideas = data.map((idea) => sampleIdea(idea))
    const byName = searchIdeas(ideas, ideas[0].name)

    expect(byName).toContain(ideas[0])
    expect(byName).toEqual(expect.arrayContaining(searchIdeas(ideas, `${ideas[0].name} ${word}`)))
  }),
))
