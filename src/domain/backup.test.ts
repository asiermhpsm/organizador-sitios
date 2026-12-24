import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import oldBackup from '../../tests/fixtures/backup-v1.json'
import secondBackup from '../../tests/fixtures/backup-v2.json'
import currentBackup from '../../tests/fixtures/backup-v3.json'
import { FULL_IDEA, ideaDataArbitrary, sampleIdea } from '../../tests/fixtures/ideas'
import { photoFilesArbitrary, sampleJpeg, samplePhoto } from '../../tests/fixtures/photos'
import { FULL_PLACE, placeDataArbitrary, samplePlace } from '../../tests/fixtures/places'
import { createBackup, parseBackup } from './backup'
import { INITIAL_CATEGORIES } from './category'
import { photoIds } from './photo'

const PHOTOS = [samplePhoto('1'), samplePhoto('2'), samplePhoto('3')]
const PLACE = { ...FULL_PLACE, id: 'full', createdAt: 1, updatedAt: 2, photos: ['1', '2'] }
const IDEA = { ...FULL_IDEA, id: 'full', createdAt: 1, updatedAt: 2, photos: ['3'] }

type Json = Record<string, unknown>

/** A good file after changing something in it. */
const fileWith = (change: Json) => JSON.stringify({
  ...(JSON.parse(createBackup({ places: [PLACE], ideas: [IDEA], categories: INITIAL_CATEGORIES }, 5, PHOTOS)) as Json), ...change,
})

const toText = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const fromText = (text: string) => Uint8Array.from(atob(text), (character) => character.charCodeAt(0))

/** The photos of a good file, as they are written. */
const TEXTS = PHOTOS.map(({ id, image, thumbnail }) => ({ id, image: toText(image), thumbnail: toText(thumbnail) }))

test('the file that the wrong ones start from is good', () => {
  expect(JSON.parse(fileWith({}))).toMatchObject({ photos: TEXTS })
  expect(parseBackup(fileWith({}))).toMatchObject({ backup: { places: [PLACE], ideas: [IDEA], photos: PHOTOS } })
  expect(photoIds([PLACE, IDEA])).toEqual(TEXTS.map(({ id }) => id))
})

test('restores exactly what it saved, whatever the places and the ideas are', () => fc.assert(
  fc.property(fc.array(placeDataArbitrary), fc.array(ideaDataArbitrary), fc.nat(), (placeData, ideaData, createdAt) => {
    const save = <T>(data: T, i: number) => ({ ...data, id: String(i), createdAt: i, updatedAt: i + 1 })
    const places = placeData.map(save)
    const ideas = ideaData.map(save)

    const result = parseBackup(createBackup({ places, ideas, categories: INITIAL_CATEGORIES }, createdAt))

    expect(result).toStrictEqual({ backup: { createdAt, places, ideas, categories: INITIAL_CATEGORIES } })
  }),
))

test('restores exactly the same photos, whatever they are', () => fc.assert(
  fc.property(fc.array(fc.array(photoFilesArbitrary, { maxLength: 2 }), { maxLength: 6 }), (groups) => {
    // One of each two groups goes to an idea.
    const owners = groups.map((files, i) => ({ files: files.map((file, n) => ({ id: `${String(i)}-${String(n)}`, ...file })) }))
    const fields = owners.map(({ files }) => (files.length > 0 ? { photos: files.map(({ id }) => id) } : {}))
    const places = fields.filter((_, i) => i % 2 === 0).map((field) => samplePlace(field))
    const ideas = fields.filter((_, i) => i % 2 === 1).map((field) => sampleIdea(field))
    const photos = owners.flatMap(({ files }) => files)
    const library = { places, ideas, categories: INITIAL_CATEGORIES }

    expect(parseBackup(createBackup(library, 1, photos))).toStrictEqual({ backup: { createdAt: 1, ...library, photos } })
  }),
))

test('writes and reads a photo larger than the pieces in which it is converted', () => {
  const image = sampleJpeg(...Array.from({ length: 100_000 }, (_, i) => (i * 7) % 256))
  const library = { places: [samplePlace({ photos: ['big'] })], ideas: [], categories: INITIAL_CATEGORIES }

  const result = parseBackup(createBackup(library, 1, [{ id: 'big', image, thumbnail: sampleJpeg() }]))

  expect('backup' in result && result.backup.photos?.[0].image).toStrictEqual(image)
})

test('a copy without photos does not mention them, but keeps everything else', () => {
  const library = { places: [PLACE], ideas: [IDEA], categories: INITIAL_CATEGORIES }

  const text = createBackup(library, 5)

  expect(text).not.toContain('photos')
  expect(parseBackup(text)).toStrictEqual({
    backup: {
      createdAt: 5,
      places: [{ ...FULL_PLACE, id: 'full', createdAt: 1, updatedAt: 2 }],
      ideas: [{ ...FULL_IDEA, id: 'full', createdAt: 1, updatedAt: 2 }],
      categories: INITIAL_CATEGORIES,
    },
  })
  expect(library.places[0].photos).toEqual(['1', '2'])
})

test('a copy with photos says so even if there are none yet', () => {
  const library = { places: [], ideas: [], categories: INITIAL_CATEGORIES }

  expect(parseBackup(createBackup(library, 5, []))).toStrictEqual({ backup: { createdAt: 5, ...library, photos: [] } })
})

test('reads a file saved with format 1, which had no ideas', () => {
  const { createdAt, places, categories } = oldBackup

  expect(parseBackup(JSON.stringify(oldBackup))).toStrictEqual({ backup: { createdAt, places, ideas: [], categories } })
})

test('does not accept a file with format 1 and ideas', () => {
  expect(parseBackup(JSON.stringify({ ...oldBackup, ideas: [] }))).toEqual({ problem: 'invalid' })
})

test('reads a file saved with format 2, as a copy made without photos', () => {
  const { createdAt, places, ideas, categories } = secondBackup

  expect(parseBackup(JSON.stringify(secondBackup)))
    .toStrictEqual({ backup: { createdAt, places, ideas, categories } })
})

test.each([
  ['2 and no ideas', { ...secondBackup, ideas: undefined }],
  ['1 and photos', { ...oldBackup, photos: [] }],
  ['2 and photos', { ...secondBackup, photos: [] }],
  ['2 and places that say that they have photos', { ...secondBackup, places: currentBackup.places }],
])('does not accept a file with format %s', (_case, file) => {
  expect(parseBackup(JSON.stringify(file))).toEqual({ problem: 'invalid' })
})

/** The photos of the sample, with their bytes. */
const samplePhotos = () => currentBackup.photos.map(({ id, image, thumbnail }) => (
  { id, image: fromText(image), thumbnail: fromText(thumbnail) }
))

test('reads a file saved with format 3', () => {
  const { createdAt, places, ideas, categories } = currentBackup

  expect(parseBackup(JSON.stringify(currentBackup)))
    .toStrictEqual({ backup: { createdAt, places, ideas, categories, photos: samplePhotos() } })
})

test('keeps writing format 3', () => {
  const { createdAt, places, ideas, categories } = currentBackup
  const library = { places, ideas, categories } as Parameters<typeof createBackup>[0]

  expect(JSON.parse(createBackup(library, createdAt, samplePhotos()))).toStrictEqual(currentBackup)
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
  expect(parseBackup('{"app":"rincones","format":4}')).toEqual({ problem: 'newer' })
})

test.each<[string, Json]>([
  ['of another app', { app: 'otra' }],
  ['without format', { format: undefined }],
  ['with a wrong format', { format: 0 }],
  ['with a format that is not a number', { format: '3' }],
  ['without date', { createdAt: undefined }],
  ['with an impossible date', { createdAt: 9e15 }],
  ['without places', { places: undefined }],
  ['with places that are not a list', { places: {} }],
  ['without categories', { categories: undefined }],
  ['with something unknown', { trips: [] }],
  ['without ideas', { ideas: undefined }],
  ['with ideas that are not a list', { ideas: {} }],
  ['with repeated ideas', { ideas: [IDEA, { ...IDEA, photos: undefined }] }],
  ['with repeated places', { places: [PLACE, { ...PLACE, photos: undefined }] }],
  ['with repeated categories', { categories: [...INITIAL_CATEGORIES, INITIAL_CATEGORIES[0]] }],
  ['without the photos of its places', { photos: undefined }],
  ['with photos that are not a list', { photos: {} }],
  ['with a photo missing', { photos: TEXTS.slice(1) }],
  ['with a photo of nobody', { photos: [...TEXTS, { ...TEXTS[0], id: 'other' }] }],
  ['with a repeated photo', { photos: [...TEXTS, TEXTS[0]] }],
  ['with a repeated photo in place of another', { photos: [TEXTS[0], TEXTS[1], TEXTS[1]] }],
  ['with a photo in two places', { places: [PLACE, { ...PLACE, id: 'other' }] }],
  ['with the same photo twice in a place', { places: [{ ...PLACE, photos: ['1', '1'] }], photos: TEXTS.filter(({ id }) => id !== '2') }],
  ['with something unknown in a photo', { photos: TEXTS.map((photo) => ({ ...photo, title: 'x' })) }],
  ['with a photo without its image', { photos: TEXTS.map((photo) => ({ ...photo, image: undefined })) }],
  ['with a photo without its thumbnail', { photos: TEXTS.map((photo) => ({ ...photo, thumbnail: '' })) }],
  ['with an image that is not base64', { photos: TEXTS.map((photo) => ({ ...photo, image: '¡no!' })) }],
  ['with an image that is not a JPEG', { photos: TEXTS.map((photo) => ({ ...photo, image: btoa('<svg>') })) }],
  ['with a thumbnail that is not a JPEG', { photos: TEXTS.map((photo) => ({ ...photo, thumbnail: btoa('<svg>') })) }],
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
  photos: [null, '1', [], [1], ['']],
  unknown: [1],
  toString: ['x'],
}

test.each(Object.entries(WRONG_FIELDS).flatMap(([name, values]) => values.map((value) => ({ name, value }))))(
  'does not accept a place whose $name is $value',
  ({ name, value }) => {
    // Without photos, which cannot be in two places: only the given field is wrong.
    const wrong = { ...PLACE, id: 'wrong', photos: undefined, [name]: value }

    expect(parseBackup(fileWith({ places: [PLACE, wrong] }))).toEqual({ problem: 'invalid' })
  },
)

test('accepts the other fields of the wrong places and ideas, so that only the wrong one is rejected', () => {
  const places = [PLACE, { ...PLACE, id: 'wrong', photos: undefined }]
  const ideas = [IDEA, { ...IDEA, id: 'wrong', photos: undefined }]

  expect(parseBackup(fileWith({ places, ideas }))).toHaveProperty('backup')
})

test.each([[1, true], [2, true], [3, false]])('a place or an idea with %i photos is valid: %s', (count, valid) => {
  const photos = TEXTS.slice(0, count)
  const ids = photos.map(({ id }) => id)

  expect('backup' in parseBackup(fileWith({ places: [{ ...PLACE, photos: ids }], ideas: [], photos }))).toBe(valid)
  expect('backup' in parseBackup(fileWith({ places: [], ideas: [{ ...IDEA, photos: ids }], photos }))).toBe(valid)
})

test.each([null, 1, 'x', [], {}])('does not accept %j as a place or an idea', (value) => {
  expect(parseBackup(fileWith({ places: [value] }))).toEqual({ problem: 'invalid' })
  expect(parseBackup(fileWith({ ideas: [value] }))).toEqual({ problem: 'invalid' })
})

const WRONG_IDEA_FIELDS: Record<string, unknown[]> = {
  id: WRONG_FIELDS.id,
  name: WRONG_FIELDS.name,
  recipients: WRONG_FIELDS.tags,
  occasions: WRONG_FIELDS.tags,
  bought: WRONG_FIELDS.visited,
  createdAt: WRONG_FIELDS.createdAt,
  updatedAt: WRONG_FIELDS.updatedAt,
  price: [null, -1, 1000000, '25'],
  website: WRONG_FIELDS.website,
  shop: [null, 1, ''],
  location: WRONG_FIELDS.location,
  notes: WRONG_FIELDS.notes,
  photos: WRONG_FIELDS.photos,
  visited: [true],
}

test.each(Object.entries(WRONG_IDEA_FIELDS).flatMap(([name, values]) => values.map((value) => ({ name, value }))))(
  'does not accept an idea whose $name is $value',
  ({ name, value }) => {
    const wrong = { ...IDEA, id: 'wrong', photos: undefined, [name]: value }

    expect(parseBackup(fileWith({ ideas: [IDEA, wrong] }))).toEqual({ problem: 'invalid' })
  },
)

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

  const ideas = [sampleIdea({ price: 0 }), sampleIdea({ price: 999999.99 })]

  expect(parseBackup(fileWith({ places, ideas, createdAt: 0, photos: [] }))).toMatchObject({ backup: { places, ideas } })
})
