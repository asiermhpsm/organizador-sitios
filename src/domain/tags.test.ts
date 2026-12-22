import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { samplePlace } from '../../tests/fixtures/places'
import { addTag, knownTags, suggestTags } from './tags'
import { normalizeText } from './text'

test('lists the tags in use once, the most used first and then alphabetically', () => {
  const places = [['tranquilo', 'ajedrez'], ['ramen', 'tranquilo'], ['ñoquis'], []].map((tags) => samplePlace({ tags }))

  expect(knownTags(places)).toEqual(['tranquilo', 'ajedrez', 'ñoquis', 'ramen'])
})

test('adds a tag at the end, cleaning the spaces', () => {
  expect(addTag(['ajedrez'], '  versión   original ', [])).toEqual(['ajedrez', 'versión original'])
})

test.each(['', '   ', 'ajedrez', ' AJEDREZ '])('ignores blank or repeated tags: "%s"', (text) => {
  expect(addTag(['ajedrez'], text, [])).toEqual(['ajedrez'])
})

test('keeps the spelling of a known tag', () => {
  expect(addTag([], 'BOLLERIA', ['ramen', 'bollería'])).toEqual(['bollería'])
})

test('suggests the tags that contain the text, except the chosen ones', () => {
  const known = ['tranquilo', 'bollería', 'Tranvía', 'ramen']

  expect(suggestTags(known, [], 'TRAN')).toEqual(['tranquilo', 'Tranvía'])
  expect(suggestTags(known, ['TRANQUILO'], 'tran')).toEqual(['Tranvía'])
  expect(suggestTags(known, [], 'eria')).toEqual(['bollería'])
  expect(suggestTags(known, [], '')).toEqual(known)
  expect(suggestTags(known, [], 'sushi')).toEqual([])
})

test('suggests at most eight tags', () => {
  const known = Array.from({ length: 10 }, (_, i) => `tag ${String(i)}`)

  expect(suggestTags(known, [], '')).toEqual(known.slice(0, 8))
})

test('never keeps two equivalent tags, whatever is added', () => {
  return fc.assert(fc.property(fc.array(fc.string()), fc.array(fc.string()), (texts, known) => {
    const tags = texts.reduce<string[]>((current, text) => addTag(current, text, known), [])
    expect(new Set(tags.map(normalizeText)).size).toBe(tags.length)
  }))
})
