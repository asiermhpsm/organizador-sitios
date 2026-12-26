import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { placeDataArbitrary, samplePlace } from '../../tests/fixtures/places'
import { INITIAL_CATEGORIES } from './category'
import { findByName, searchPlaces } from './search'

const CAFE = samplePlace({ name: 'Rincón de Álvaro', categoryId: 'cafe', tags: ['ajedrez', 'muy tranquilo'] })
const RESTAURANT = samplePlace({ name: 'Taberna Ñandú', categoryId: 'restaurant', cuisine: 'Japonesa' })
const LOST = samplePlace({ name: 'Mirador', categoryId: 'deleted-category', notes: 'Secreto', website: 'https://vistas.example/' })
const ALL = [CAFE, RESTAURANT, LOST]

test.each([
  ['a blank text', '   ', ALL],
  ['part of the name', 'aber', [RESTAURANT]],
  ['no accents', 'rincon alvaro', [CAFE]],
  ['capitals and accents that are not there', 'TÁBERNA', [RESTAURANT]],
  ['the letter ñ as n', 'nandu', [RESTAURANT]],
  ['the category', 'café', [CAFE]],
  ['"Otros" when the category does not exist', 'otros', [LOST]],
  ['the cuisine', 'japo', [RESTAURANT]],
  ['a tag', 'ajedrez', [CAFE]],
  ['words from different fields, in any order', 'tranquilo   cafe alvaro', [CAFE]],
  ['one word that is missing', 'café japonesa', []],
  ['letters that only match across two fields', 'alvarocafe', []],
  ['the notes, which are not searched', 'secreto', []],
  ['the website, which is not searched', 'vistas', []],
])('searches %s', (_name, query, expected) => {
  expect(searchPlaces(ALL, INITIAL_CATEGORIES, query)).toEqual(expected)
})

test('finds any place by its own name, and more words never find more places', () => {
  const places = fc.array(placeDataArbitrary.map((data) => samplePlace(data)), { minLength: 1 })
  return fc.assert(fc.property(places, fc.string(), (all, extra) => {
    const [{ name }] = all
    const found = searchPlaces(all, INITIAL_CATEGORIES, name)
    expect(found).toContain(all[0])
    expect(found).toEqual(expect.arrayContaining(searchPlaces(all, INITIAL_CATEGORIES, `${name} ${extra}`)))
  }))
})

test('looks for saved places only by their name, in order and not too many', () => {
  const names = (text: string, places = ALL) => findByName(places, text).map(({ name }) => name)

  expect(names('ALVARO rincon')).toEqual(['Rincón de Álvaro'])
  expect(names('ajedrez')).toEqual([])
  expect(names('r')).toEqual(['Mirador', 'Rincón de Álvaro', 'Taberna Ñandú'])
  expect(names(' ¿? ')).toEqual([])
  const many = Array.from({ length: 9 }, (_, i) => samplePlace({ name: `Bar ${String(9 - i)}` }))
  expect(names('bar', many)).toEqual(['Bar 1', 'Bar 2', 'Bar 3', 'Bar 4', 'Bar 5'])
})
