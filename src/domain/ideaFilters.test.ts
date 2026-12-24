import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { ideaDataArbitrary, sampleIdea } from '../../tests/fixtures/ideas'
import type { Idea } from './idea'
import { filterIdeas, NO_IDEA_FILTERS, type IdeaFilters } from './ideaFilters'

/** Says in which group an idea ends. */
function groupOf(idea: Partial<Idea>, filters: Partial<IdeaFilters>): string {
  const { matching, unknown } = filterIdeas([sampleIdea(idea)], { ...NO_IDEA_FILTERS, ...filters })
  return matching.length > 0 ? 'matches' : unknown.length > 0 ? 'unknown' : 'hidden'
}

test.each<[string, Partial<Idea>, Partial<IdeaFilters>, string]>([
  ['one of the people', { recipients: ['Ana', 'Luis'] }, { recipients: ['Luis', 'Marta'] }, 'matches'],
  ['other people', { recipients: ['Ana'] }, { recipients: ['Luis'] }, 'hidden'],
  ['nobody in particular', {}, { recipients: ['Luis'] }, 'unknown'],
  ['one of the occasions', { occasions: ['Navidad'] }, { occasions: ['Boda', 'Navidad'] }, 'matches'],
  ['another occasion', { occasions: ['Navidad'] }, { occasions: ['Boda'] }, 'hidden'],
  ['no occasion', {}, { occasions: ['Boda'] }, 'unknown'],
  ['the exact price', { price: 20 }, { maxPrice: 20 }, 'matches'],
  ['a lower price', { price: 0 }, { maxPrice: 20 }, 'matches'],
  ['a higher price', { price: 20.01 }, { maxPrice: 20 }, 'hidden'],
  ['no price', {}, { maxPrice: 20 }, 'unknown'],
  ['bought', { bought: true }, { bought: true }, 'matches'],
  ['to buy, among the bought', {}, { bought: true }, 'hidden'],
  ['to buy', {}, { bought: false }, 'matches'],
  ['bought, among the ones to buy', { bought: true }, { bought: false }, 'hidden'],
  ['a wrong price and no person', { price: 30 }, { maxPrice: 20, recipients: ['Ana'] }, 'hidden'],
  ['the right person and no price', { recipients: ['Ana'] }, { maxPrice: 20, recipients: ['Ana'] }, 'unknown'],
])('with %s it goes to the right group (%#)', (_case, idea, filters, expected) => {
  expect(groupOf(idea, filters)).toBe(expected)
})

const ideasArbitrary = fc.array(ideaDataArbitrary.map((data) => sampleIdea(data)))
const filtersArbitrary: fc.Arbitrary<IdeaFilters> = fc.record({
  recipients: fc.subarray(['Ana', 'Luis', 'Marta']),
  occasions: fc.subarray(['Navidad', 'Cumpleaños']),
  maxPrice: fc.constantFrom(20, 50, 100),
  bought: fc.boolean(),
}, { requiredKeys: ['recipients', 'occasions'] })

test('without filters every idea matches, in the same order', () => fc.assert(
  fc.property(ideasArbitrary, (ideas) => {
    expect(filterIdeas(ideas, NO_IDEA_FILTERS)).toEqual({ matching: ideas, unknown: [] })
  }),
))

test('no idea is repeated or in both groups, and both keep the order', () => fc.assert(
  fc.property(ideasArbitrary, filtersArbitrary, (ideas, filters) => {
    const { matching, unknown } = filterIdeas(ideas, filters)

    expect(matching).toEqual(ideas.filter((idea) => matching.includes(idea)))
    expect(unknown).toEqual(ideas.filter((idea) => unknown.includes(idea) && !matching.includes(idea)))
  }),
))

test('adding a filter never adds matches, and never shows a hidden idea', () => fc.assert(
  fc.property(ideasArbitrary, filtersArbitrary, fc.boolean(), (ideas, filters, bought) => {
    const before = filterIdeas(ideas, { ...filters, bought: undefined })
    const after = filterIdeas(ideas, { ...filters, bought })

    expect(before.matching).toEqual(expect.arrayContaining(after.matching))
    expect([...before.matching, ...before.unknown]).toEqual(expect.arrayContaining([...after.matching, ...after.unknown]))
  }),
))
