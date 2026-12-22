import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import oldBackup from '../../tests/fixtures/backup-v1.json'
import { FULL_PLACE, placeDataArbitrary, samplePlace } from '../../tests/fixtures/places'
import { createBackup, parseBackup } from './backup'
import { INITIAL_CATEGORIES } from './category'

const PLACE = { ...FULL_PLACE, id: 'full', createdAt: 1, updatedAt: 2 }

type Json = Record<string, unknown>

/** A good file after changing something in it. */
const fileWith = (change: Json) => JSON.stringify({
  ...(JSON.parse(createBackup({ places: [PLACE], categories: INITIAL_CATEGORIES }, 5)) as Json), ...change,
})

test('restores exactly what it saved, whatever the places are', () => fc.assert(
  fc.property(fc.array(placeDataArbitrary), fc.nat(), (data, createdAt) => {
    const places = data.map((place, i) => ({ ...place, id: String(i), createdAt: i, updatedAt: i + 1 }))

    const result = parseBackup(createBackup({ places, categories: INITIAL_CATEGORIES }, createdAt))

    expect(result).toStrictEqual({ backup: { createdAt, places, categories: INITIAL_CATEGORIES } })
  }),
))

test('reads a file saved with format 1', () => {
  const { createdAt, places, categories } = oldBackup

  expect(parseBackup(JSON.stringify(oldBackup))).toStrictEqual({ backup: { createdAt, places, categories } })
})

test('keeps writing format 1', () => {
  const { createdAt, places, categories } = oldBackup

  expect(JSON.parse(createBackup({ places, categories } as Parameters<typeof createBackup>[0], createdAt)))
    .toStrictEqual(oldBackup)
})

test('a cut file is never read', () => {
  const text = fileWith({})

  for (let length = 0; length < text.length; length += 1) {
    expect(parseBackup(text.slice(0, length))).toEqual({ problem: 'invalid' })
  }
})

test.each(['', 'hola', 'null', '3', '"rincones"', '[]', '{}', '{"places":[],"categories":[]}'])(
  'does not accept %j',
  (text) => { expect(parseBackup(text)).toEqual({ problem: 'invalid' }) },
)

test('recognises a copy of a later version, even if everything else changed', () => {
  expect(parseBackup('{"app":"rincones","format":2}')).toEqual({ problem: 'newer' })
})

test.each<[string, Json]>([
  ['of another app', { app: 'otra' }],
  ['without format', { format: undefined }],
  ['with a wrong format', { format: 0 }],
  ['with a format that is not a number', { format: '2' }],
  ['without date', { createdAt: undefined }],
  ['with an impossible date', { createdAt: 9e15 }],
  ['without places', { places: undefined }],
  ['with places that are not a list', { places: {} }],
  ['without categories', { categories: undefined }],
  ['with something unknown', { ideas: [] }],
  ['with repeated places', { places: [PLACE, PLACE] }],
  ['with repeated categories', { categories: [...INITIAL_CATEGORIES, INITIAL_CATEGORIES[0]] }],
  ['without "Otros"', { categories: INITIAL_CATEGORIES.filter(({ id }) => id !== 'other') }],
])('does not accept a file %s', (_case, change) => {
  expect(parseBackup(fileWith(change))).toEqual({ problem: 'invalid' })
})

const WRONG_FIELDS: Record<string, unknown[]> = {
  id: [undefined, null, 1, ''],
  name: [undefined, null, 1, '', '  '],
  categoryId: [undefined, null, 1, ''],
  tags: [undefined, null, 'tag', [1], ['']],
  visited: [undefined, null, 'true', 1],
  createdAt: [undefined, null, '1', -1, 9e15],
  updatedAt: [undefined, null, '1', -1, 9e15],
  location: [null, [], '40, -3', {}, { lat: 1 }, { lng: 1 }, { lat: 91, lng: 0 }, { lat: -91, lng: 0 },
    { lat: 0, lng: 181 }, { lat: 0, lng: -181 }, { lat: '1', lng: 1 }, { lat: 1, lng: 1, alt: 1 }],
  price: [null, 0, 5, '1'],
  rating: [null, 0, 6, 1.5],
  setting: [null, 'both'],
  needsBooking: [null, 'no'],
  cuisine: [null, 1, ''],
  routeKm: [null, -1, 10000, '9'],
  routeDifficulty: [null, 'extreme'],
  dates: [null, [], {}, { yearly: 1 }, { yearly: false, start: '1-12-2026' }, { yearly: false, end: 'x2026-12-01' },
    { yearly: false, end: '2026-12-01x' }, { yearly: false, start: '2026-13-40' }, { yearly: false, start: 1 },
    { yearly: false, start: ['2026-12-01'] }, { yearly: false, start: '+002026-12-01' },
    { yearly: false, start: '2026-12-01 10:00' }, { yearly: false, end: '' }, { yearly: false, day: 1 }],
  website: [null, 1, '', ['https://a.example'], 'javascript:alert(1)', 'x https://a.example'],
  notes: [null, 1, ''],
  unknown: [1],
  toString: ['x'],
}

test.each(Object.entries(WRONG_FIELDS).flatMap(([name, values]) => values.map((value) => ({ name, value }))))(
  'does not accept a place whose $name is $value',
  ({ name, value }) => {
    const wrong = { ...PLACE, id: 'wrong', [name]: value }

    expect(parseBackup(fileWith({ places: [PLACE, wrong] }))).toEqual({ problem: 'invalid' })
  },
)

test.each([null, 1, 'x', [], {}])('does not accept %j as a place', (place) => {
  expect(parseBackup(fileWith({ places: [place] }))).toEqual({ problem: 'invalid' })
})

test.each([{ id: '' }, { name: ' ' }, { icon: 1 }, { order: '1' }, { order: null }, { color: 'red' }])(
  'does not accept a category with %j',
  (change) => {
    const categories = [...INITIAL_CATEGORIES, { id: 'own', name: 'Propia', icon: 'bed', order: 12, ...change }]

    expect(parseBackup(fileWith({ categories }))).toEqual({ problem: 'invalid' })
  },
)

test('accepts the limits of each field', () => {
  const places = [
    samplePlace({ createdAt: 0, updatedAt: 8.64e15, location: { lat: 90, lng: 180 }, routeKm: 9999.99 }),
    samplePlace({ location: { lat: -90, lng: -180 }, price: 4, rating: 5, website: 'HTTP://a.example' }),
  ]

  expect(parseBackup(fileWith({ places, createdAt: 0 }))).toMatchObject({ backup: { places } })
})
