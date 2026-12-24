import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { sampleIdea } from '../../tests/fixtures/ideas'
import { samplePlace } from '../../tests/fixtures/places'
import { INITIAL_CATEGORIES, OTHER_CATEGORY_ID } from './category'
import { FLORENCE, ROME, sampleTrip } from '../../tests/fixtures/trips'
import { countLibrary, mergeLibraries, type Library } from './library'
import type { Mark } from './trip'

const OTHER = { id: OTHER_CATEGORY_ID, name: 'Otros', icon: 'other', order: 11 }
const library = (places: Library['places'], categories = [OTHER], ideas: Library['ideas'] = []): Library =>
  ({ places, ideas, categories, trips: [], marks: [] })

test('adds what only the copy has and keeps what only the phone has', () => {
  const mine = samplePlace({ name: 'Mío' })
  const copied = samplePlace({ name: 'De la copia' })

  expect(mergeLibraries(library([mine]), library([copied])).places).toEqual([mine, copied])
})

test.each([
  ['the copy when it is later', 1, 2, 'Copia'],
  ['the phone when it is later', 2, 1, 'Móvil'],
  ['the phone when both are from the same moment', 1, 1, 'Móvil'],
])('if both have a place, keeps the one of %s', (_case, phone, copy, expected) => {
  const current = library([samplePlace({ id: 'same', name: 'Móvil', updatedAt: phone })])
  const other = library([samplePlace({ id: 'same', name: 'Copia', updatedAt: copy })])

  expect(mergeLibraries(current, other).places.map(({ name }) => name)).toEqual([expected])
})

test('the trips and the marks are joined with the same rules', () => {
  const [mine, copied] = [sampleTrip(), sampleTrip()]
  const versions = [1, 2].map((updatedAt) => sampleTrip({ id: 'same', updatedAt }))
  const marks: Mark[] = [1, 2].map((updatedAt) => ({ id: 'IT', state: 'visited', updatedAt }))
  const phone = { ...library([]), trips: [mine, versions[0]], marks: [marks[1]] }
  const copy = { ...library([]), trips: [versions[1], copied], marks: [marks[0]] }

  expect(mergeLibraries(phone, copy)).toMatchObject({ trips: [mine, versions[1], copied], marks: [marks[1]] })
})

test('the home of the phone stays, unless only the copy has one', () => {
  const merge = (home?: Library['home'], copied?: Library['home']) => mergeLibraries({ ...library([]), home }, { ...library([]), home: copied })

  expect(merge(ROME, FLORENCE).home).toEqual(ROME)
  expect(merge(undefined, FLORENCE).home).toEqual(FLORENCE)
  expect(merge()).not.toHaveProperty('home')
})

test('counts everything, with the photos of any of them', () => {
  expect(countLibrary({
    ...library([samplePlace({ photos: ['1', '2'] }), samplePlace()], [OTHER], [sampleIdea({ photos: ['3'] })]),
    trips: [sampleTrip({ photos: ['4'] }), sampleTrip(), sampleTrip()],
    marks: [
      { id: 'IT', state: 'visited', updatedAt: 1 }, { id: 'PE', state: 'wanted', updatedAt: 1 }, { id: 'ES-M', state: 'visited', updatedAt: 1 },
    ],
  })).toEqual({ places: 2, ideas: 1, trips: 3, marks: 2, provinces: 1, photos: 4 })
})

test('the ideas are joined with the same rules', () => {
  const mine = sampleIdea({ name: 'Mía' })
  const copied = sampleIdea({ name: 'De la copia' })
  const versions = [1, 2].map((updatedAt) => sampleIdea({ id: 'same', name: String(updatedAt), updatedAt }))
  const merge = (current: Library['ideas'], copy: Library['ideas']) =>
    mergeLibraries(library([], [OTHER], current), library([], [OTHER], copy)).ideas

  expect(merge([mine], [copied])).toEqual([mine, copied])
  expect(merge([versions[0]], [versions[1]])).toEqual([versions[1]])
  expect(merge([versions[1]], [versions[0]])).toEqual([versions[1]])
})

test('adds the missing categories at the end, in their order, and keeps the current ones', () => {
  const current = library([], [{ id: 'cafe', name: 'Cafeterías', icon: 'book', order: 4 }, OTHER])
  const copy = library([], [
    { id: 'beach', name: 'Playas', icon: 'beach', order: 7 },
    { id: 'hotel', name: 'Hoteles', icon: 'bed', order: 3 },
    { id: 'cafe', name: 'Café', icon: 'cafe', order: 1 },
    { ...OTHER, name: 'Varios' },
  ])

  expect(mergeLibraries(current, copy).categories).toEqual([
    ...current.categories,
    { id: 'hotel', name: 'Hoteles', icon: 'bed', order: 12 },
    { id: 'beach', name: 'Playas', icon: 'beach', order: 13 },
  ])
})

test('joins the categories with the same name and moves their places', () => {
  const current = library([], [{ id: 'mine', name: 'Cafés', icon: 'cafe', order: 0 }, OTHER])
  const copy = library(
    [samplePlace({ id: 'moved', categoryId: 'copied' }), samplePlace({ id: 'kept', categoryId: 'other' })],
    [{ id: 'copied', name: 'CAFES', icon: 'bed', order: 0 }, OTHER],
  )

  const merged = mergeLibraries(current, copy)

  expect(merged.categories).toEqual(current.categories)
  expect(merged.places.map(({ id, categoryId }) => [id, categoryId])).toEqual([['moved', 'mine'], ['kept', 'other']])
})

const libraryArbitrary: fc.Arbitrary<Library> = fc.uniqueArray(
  fc.record({ id: fc.integer({ min: 0, max: 9 }).map(String), updatedAt: fc.integer({ min: 0, max: 5 }) }),
  { selector: ({ id }) => id },
).map((places) => library(places.map((place) => samplePlace(place)), INITIAL_CATEGORIES))

test('never loses a place, never goes back in time and merging twice changes nothing', () => fc.assert(
  fc.property(libraryArbitrary, libraryArbitrary, (current, copy) => {
    const merged = mergeLibraries(current, copy)
    const all = [...current.places, ...copy.places]

    expect(new Set(merged.places.map(({ id }) => id))).toEqual(new Set(all.map(({ id }) => id)))
    expect(merged.places).toHaveLength(new Set(all.map(({ id }) => id)).size)
    for (const place of merged.places) {
      expect(place.updatedAt).toBe(Math.max(...all.filter(({ id }) => id === place.id).map(({ updatedAt }) => updatedAt)))
    }
    expect(mergeLibraries(merged, copy)).toEqual(merged)
  }),
))

test('does not change the data it receives', () => {
  const current = library([samplePlace({ id: 'same' })])
  const copy = library([samplePlace({ id: 'same', updatedAt: 9 })], INITIAL_CATEGORIES)
  const before = structuredClone([current, copy])

  mergeLibraries(current, copy)

  expect([current, copy]).toEqual(before)
})
