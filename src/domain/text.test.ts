import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { normalizeText, toKey } from './text'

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

test.each([
  [' Saint-Tropez ', 'saint tropez'], ['«Café  Luna»!', 'cafe luna'], ["L'Àpat 21", 'l apat 21'], ['Ñam', 'nam'], ['東京', '東京'], ['¿?', ''],
])('leaves only the letters and numbers of "%s"', (name, expected) => {
  expect(toKey(name)).toBe(expected)
})
