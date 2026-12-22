import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { normalizeText } from './text'

test.each([
  ['  Café  ', 'cafe'],
  ['PASTELERÍA', 'pasteleria'],
  ['Ñandú Güell', 'nandu guell'],
  ['', ''],
])('normalizes "%s"', (text, expected) => {
  expect(normalizeText(text)).toBe(expected)
})

test('normalizing twice changes nothing', () => {
  return fc.assert(fc.property(fc.string({ unit: 'grapheme' }), (text) => {
    const once = normalizeText(text)
    expect(normalizeText(once).trim()).toBe(once.trim())
  }))
})
