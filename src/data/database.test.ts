import { afterEach, expect, test } from 'vitest'
import oldDatabase from '../../tests/fixtures/database-v1.json'
import secondDatabase from '../../tests/fixtures/database-v2.json'
import thirdDatabase from '../../tests/fixtures/database-v3.json'
import currentDatabase from '../../tests/fixtures/database-v4.json'
import { samplePhoto } from '../../tests/fixtures/photos'
import { INITIAL_CATEGORIES } from '../domain/category'
import type { Idea } from '../domain/idea'
import { db } from './database'
import { addPlace } from './places'
import { addTrip } from './trips'

afterEach(async () => { await db.delete() })

/** Creates the database as a version of the app did, without using the current code. */
function createDatabase(version: number, content: Record<string, object[]>): Promise<void> {
  return new Promise((resolve, reject) => {
    // Dexie multiplies its versions by 10.
    const request = indexedDB.open('rincones', version * 10)
    request.onupgradeneeded = () => {
      for (const [name, rows] of Object.entries(content)) {
        const store = request.result.createObjectStore(name, { keyPath: 'id' })
        for (const row of rows) store.add(row)
      }
    }
    request.onerror = () => { reject(new Error('Could not create the old database')) }
    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
  })
}

test('starts empty, with the initial categories', async () => {
  await db.open()

  expect(await db.places.count()).toBe(0)
  expect(await db.ideas.count()).toBe(0)
  expect(await db.photos.count()).toBe(0)
  expect(await db.thumbnails.count()).toBe(0)
  expect(await db.trips.count()).toBe(0)
  expect(await db.marks.count()).toBe(0)
  expect(await db.settings.count()).toBe(0)
  expect(await db.categories.orderBy('id').count()).toBe(12)
  expect((await db.categories.toArray()).sort((a, b) => a.order - b.order)).toEqual(INITIAL_CATEGORIES)
})

test('opens a version 1 database without losing or adding anything', async () => {
  await createDatabase(1, oldDatabase)

  await db.open()

  expect(await db.places.toArray()).toEqual(oldDatabase.places)
  expect((await db.categories.toArray()).sort((a, b) => a.order - b.order)).toEqual(oldDatabase.categories)
  expect(await db.ideas.count()).toBe(0)
})

test('the ideas can be saved after opening a version 1 database', async () => {
  await createDatabase(1, oldDatabase)
  const [idea] = currentDatabase.ideas as Idea[]
  await db.open()

  await db.ideas.add(idea)
  db.close()
  await db.open()

  expect(await db.ideas.toArray()).toEqual([idea])
  expect(await db.places.toArray()).toEqual(oldDatabase.places)
})

test('opens a version 2 database without losing or adding anything', async () => {
  await createDatabase(2, secondDatabase)

  await db.open()

  expect(await db.places.toArray()).toEqual(secondDatabase.places)
  expect(await db.ideas.toArray()).toEqual(secondDatabase.ideas)
  expect((await db.categories.toArray()).sort((a, b) => a.order - b.order)).toEqual(secondDatabase.categories)
  expect(await db.photos.count()).toBe(0)
  expect(await db.thumbnails.count()).toBe(0)
})

test.each([[1, oldDatabase], [2, secondDatabase]])('the photos can be saved after opening a version %i database', async (version, content) => {
  await createDatabase(version, content)
  const photo = samplePhoto('new')
  await db.open()

  const id = await addPlace(
    { name: 'Bar', categoryId: 'bar', tags: [], visited: false }, { ids: ['new'], added: [photo] },
  )

  expect(await db.places.get(id)).toMatchObject({ photos: ['new'] })
  expect(await db.photos.toArray()).toEqual([{ id: 'new', bytes: photo.image }])
  expect(await db.places.count()).toBe(content.places.length + 1)
})

/** The bytes are written in base64 in the samples. */
const readBytes = (rows: { id: string; bytes: string }[]) =>
  rows.map(({ id, bytes }) => ({ id, bytes: Uint8Array.from(atob(bytes), (letter) => letter.charCodeAt(0)) }))

test('opens a version 3 database without losing or adding anything, and the trips can be saved', async () => {
  const [photos, thumbnails] = [readBytes(thirdDatabase.photos), readBytes(thirdDatabase.thumbnails)]
  await createDatabase(3, { ...thirdDatabase, photos, thumbnails })

  await db.open()

  expect(await db.places.toArray()).toEqual(thirdDatabase.places)
  expect(await db.ideas.toArray()).toEqual(thirdDatabase.ideas)
  expect((await db.categories.toArray()).sort((a, b) => a.order - b.order)).toEqual(thirdDatabase.categories)
  expect(await db.photos.toArray()).toEqual(photos)
  expect(await db.thumbnails.toArray()).toEqual(thumbnails)
  expect([await db.trips.count(), await db.marks.count(), await db.settings.count()]).toEqual([0, 0, 0])

  const id = await addTrip({ countries: ['IT'], cities: [] })
  db.close()
  await db.open()
  expect(await db.trips.toArray()).toMatchObject([{ id, countries: ['IT'] }])
  expect(await db.places.toArray()).toEqual(thirdDatabase.places)
})

test('keeps opening a version 4 database as it was saved', async () => {
  const [photos, thumbnails] = [readBytes(currentDatabase.photos), readBytes(currentDatabase.thumbnails)]
  await createDatabase(4, { ...currentDatabase, photos, thumbnails })

  await db.open()

  expect(await db.places.toArray()).toEqual(currentDatabase.places)
  expect(await db.ideas.toArray()).toEqual(currentDatabase.ideas)
  expect((await db.categories.toArray()).sort((a, b) => a.order - b.order)).toEqual(currentDatabase.categories)
  expect(await db.photos.toArray()).toEqual(photos)
  expect(await db.thumbnails.toArray()).toEqual(thumbnails)
  expect(await db.trips.toArray()).toEqual(currentDatabase.trips)
  expect(await db.marks.toArray()).toEqual(currentDatabase.marks)
  expect(await db.settings.toArray()).toEqual(currentDatabase.settings)
})
