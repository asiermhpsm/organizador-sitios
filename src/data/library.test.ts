import * as fc from 'fast-check'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { sampleIdea } from '../../tests/fixtures/ideas'
import { samplePhoto } from '../../tests/fixtures/photos'
import { samplePlace } from '../../tests/fixtures/places'
import { FLORENCE, ROME, sampleTrip } from '../../tests/fixtures/trips'
import { INITIAL_CATEGORIES } from '../domain/category'
import type { Library } from '../domain/library'
import { photoIds, withoutPhotos } from '../domain/photo'
import { db } from './database'
import { readLibrary, restoreLibrary } from './library'
import { putPhotos, readPhotos } from './photos'

const MINE = samplePlace({ id: 'a-mine', name: 'Mío' })
const OLD = samplePlace({ id: 'b-shared', name: 'Antiguo', updatedAt: 1 })
const NEW = samplePlace({ id: 'b-shared', name: 'Nuevo', updatedAt: 2 })
const COPIED = samplePlace({ id: 'c-copied', name: 'Copiado', categoryId: 'hotel' })
const MY_IDEA = sampleIdea({ id: 'a-mine', name: 'Mía' })
const OLD_IDEA = sampleIdea({ id: 'b-shared', name: 'Antigua', updatedAt: 1 })
const NEW_IDEA = sampleIdea({ id: 'b-shared', name: 'Nueva', updatedAt: 2 })
const HOTEL = { id: 'hotel', name: 'Hoteles', icon: 'bed', order: 0 }
const COPY: Library = {
  places: [NEW, COPIED], ideas: [NEW_IDEA], categories: [HOTEL, INITIAL_CATEGORIES[11]], trips: [], marks: [],
}

const saved = async (): Promise<Library> => {
  const library = await readLibrary()
  return { ...library, categories: library.categories.sort((a, b) => a.order - b.order) }
}

beforeEach(async () => {
  await db.places.bulkAdd([MINE, OLD])
  await db.ideas.bulkAdd([MY_IDEA, OLD_IDEA])
})

afterEach(async () => {
  await db.delete()
  await db.open()
})

test('replacing leaves only the copy', async () => {
  await restoreLibrary(COPY, 'replace')

  expect(await saved()).toEqual(COPY)
})

test('merging joins the copy with the current data', async () => {
  await restoreLibrary(COPY, 'merge')

  expect(await saved()).toEqual({
    places: [MINE, NEW, COPIED],
    ideas: [MY_IDEA, NEW_IDEA],
    categories: [...INITIAL_CATEGORIES, { ...HOTEL, order: 12 }],
    trips: [],
    marks: [],
  })
})

test.each(['replace', 'merge'] as const)('if %s fails at the last step, nothing changes', async (mode) => {
  const before = await saved()
  const fail = () => { throw new Error('Disk full') }
  db.categories.hook('creating', fail)

  await expect(restoreLibrary(COPY, mode)).rejects.toThrow('Disk full')
  db.categories.hook('creating').unsubscribe(fail)

  expect(await saved()).toEqual(before)
})

const MY_TRIP = sampleTrip({ id: 'a-mine' })
const COPIED_TRIP = sampleTrip({ id: 'b-copied', cities: [ROME] })
const MY_MARK = { id: 'FR', state: 'visited' as const, updatedAt: 1 }
const COPIED_MARK = { id: 'PT', state: 'visited' as const, updatedAt: 1 }

test('the trips, the marks and the home are restored with everything else', async () => {
  await db.trips.add(MY_TRIP)
  await db.marks.add(MY_MARK)
  const copy = { ...COPY, trips: [COPIED_TRIP], marks: [COPIED_MARK], home: FLORENCE }

  await restoreLibrary(copy, 'merge')
  expect(await saved()).toMatchObject({ trips: [MY_TRIP, COPIED_TRIP], marks: [MY_MARK, COPIED_MARK], home: FLORENCE })

  await restoreLibrary(copy, 'replace')
  expect(await saved()).toEqual(copy)

  // As a copy made before they existed.
  await restoreLibrary(COPY, 'merge')
  expect(await saved()).toMatchObject({ trips: [COPIED_TRIP], marks: [COPIED_MARK], home: FLORENCE })
  await restoreLibrary(COPY, 'replace')
  expect(await saved()).toEqual(COPY)
})

test.each(['replace', 'merge'] as const)('if the last thing to %s fails, the trips do not change', async (mode) => {
  await db.trips.add(MY_TRIP)
  const before = await saved()
  const fail = () => { throw new Error('Disk full') }
  db.settings.hook('creating', fail)

  await expect(restoreLibrary({ ...COPY, trips: [COPIED_TRIP], home: ROME }, mode)).rejects.toThrow('Disk full')
  db.settings.hook('creating').unsubscribe(fail)

  expect(await saved()).toEqual(before)
})

test('a copy without photos keeps the one of a trip', async () => {
  await putPhotos([samplePhoto('trip')])
  await db.trips.add({ ...MY_TRIP, photos: ['trip'] })

  await restoreLibrary({ ...COPY, trips: [{ ...MY_TRIP, name: 'Copiado' }] }, 'replace')

  expect(await db.trips.toArray()).toEqual([{ ...MY_TRIP, name: 'Copiado', photos: ['trip'] }])
  expect(await db.photos.toCollection().primaryKeys()).toEqual(['trip'])
})

const [FIRST, SECOND, THIRD] = [samplePhoto('1'), samplePhoto('2'), samplePhoto('3')]

/** The photos that are saved, after checking that they are exactly those of the places and the ideas. */
async function savedPhotos() {
  const { places, ideas } = await saved()
  const ids = await db.photos.toCollection().primaryKeys()
  expect(photoIds([...places, ...ideas]).toSorted()).toEqual(ids)
  expect(await db.thumbnails.toCollection().primaryKeys()).toEqual(ids)
  return readPhotos(ids)
}

const photosOf = async (id: string) => (await db.places.get(id))?.photos

test('replacing with a copy that has photos leaves only those', async () => {
  await putPhotos([FIRST, SECOND])
  await db.places.update('a-mine', { photos: ['1'] })
  await db.places.update('b-shared', { photos: ['2'] })

  await restoreLibrary({
    ...COPY, places: [NEW, { ...COPIED, photos: ['3'] }], photos: [THIRD],
  }, 'replace')

  expect(await savedPhotos()).toEqual([THIRD])
  expect(await photosOf('b-shared')).toBeUndefined()
  expect(await photosOf('c-copied')).toEqual(['3'])
})

test('replacing with a copy without photos keeps those of what the copy has', async () => {
  await putPhotos([FIRST, SECOND, THIRD])
  await db.places.update('a-mine', { photos: ['1'] })
  await db.places.update('b-shared', { photos: ['2'] })
  await db.ideas.update('b-shared', { photos: ['3'] })

  await restoreLibrary(COPY, 'replace')

  expect(await savedPhotos()).toEqual([SECOND, THIRD])
  expect(await db.places.get('b-shared')).toEqual({ ...NEW, photos: ['2'] })
  expect(await db.ideas.get('b-shared')).toEqual({ ...NEW_IDEA, photos: ['3'] })
})

test('merging with a copy without photos never touches them', async () => {
  await putPhotos([FIRST, SECOND])
  await db.places.update('a-mine', { photos: ['1'] })
  await db.places.update('b-shared', { photos: ['2'] })

  await restoreLibrary(COPY, 'merge')

  expect(await savedPhotos()).toEqual([FIRST, SECOND])
  expect(await db.places.get('b-shared')).toEqual({ ...NEW, photos: ['2'] })
})

test.each([
  ['the copy, if it is later', 2, ['2', '3']],
  ['the phone, if it is later', 0, ['1']],
])('when merging, the photos go with the version that stays: %s', async (_case, updatedAt, expected) => {
  await putPhotos([FIRST])
  await db.places.update('b-shared', { photos: ['1'] })

  await restoreLibrary({
    places: [{ ...OLD, updatedAt, photos: ['2', '3'] }], ideas: [], categories: INITIAL_CATEGORIES, trips: [], marks: [],
    photos: [SECOND, THIRD],
  }, 'merge')

  expect(await photosOf('b-shared')).toEqual(expected)
  expect((await savedPhotos()).map(({ id }) => id)).toEqual(expected)
})

test.each(['replace', 'merge'] as const)('if there is no room for the photos of a copy, %s changes nothing', async (mode) => {
  await putPhotos([FIRST])
  await db.places.update('b-shared', { photos: ['1'] })
  const before = await saved()
  const fail = () => { throw new Error('Disk full') }
  db.thumbnails.hook('creating', fail)

  await expect(restoreLibrary({
    ...COPY, places: [{ ...COPIED, photos: ['2'] }], photos: [SECOND],
  }, mode)).rejects.toThrow('Disk full')
  db.thumbnails.hook('creating').unsubscribe(fail)

  expect(await saved()).toEqual(before)
  expect(await savedPhotos()).toEqual([FIRST])
})

/** Places with their photos: each version of a place has its own, because a photo never changes. */
const phoneArbitrary = (side: string) => fc.uniqueArray(
  fc.record({ id: fc.constantFrom('a', 'b', 'c', 'd'), updatedAt: fc.nat({ max: 3 }), photos: fc.nat({ max: 2 }) }),
  { selector: ({ id }) => id },
).map((places) => places.map(({ id, updatedAt, photos }) => samplePlace({
  id, updatedAt, ...(photos > 0 && { photos: ['x', 'y'].slice(0, photos).map((n) => `${side}-${id}-${n}`) }),
})))

test('whatever is restored, no photo is left without its place nor the other way round', () => fc.assert(
  fc.property(
    phoneArbitrary('phone'), phoneArbitrary('copy'), fc.boolean(), fc.constantFrom('replace' as const, 'merge' as const),
    async (phone, places, hasPhotos, mode) => {
      await Promise.all([db.places.clear(), db.ideas.clear(), db.photos.clear(), db.thumbnails.clear()])
      await db.places.bulkAdd(phone)
      await putPhotos(photoIds(phone).map(samplePhoto))

      await restoreLibrary({
        places: hasPhotos ? places : withoutPhotos(places),
        ideas: [],
        categories: INITIAL_CATEGORIES,
        trips: [],
        marks: [],
        ...(hasPhotos && { photos: photoIds(places).map(samplePhoto) }),
      }, mode)

      await savedPhotos()
      if (!hasPhotos) {
        for (const { id, photos } of phone) {
          if (mode === 'merge' || places.some((place) => place.id === id)) expect(await photosOf(id)).toEqual(photos)
        }
      }
    },
  ),
  { numRuns: 60 },
))
