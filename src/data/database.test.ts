import { afterEach, expect, test } from 'vitest'
import oldDatabase from '../../tests/fixtures/database-v1.json'
import currentDatabase from '../../tests/fixtures/database-v2.json'
import { INITIAL_CATEGORIES } from '../domain/category'
import type { Idea } from '../domain/idea'
import { db } from './database'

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

test('keeps opening a version 2 database as it was saved', async () => {
  await createDatabase(2, currentDatabase)

  await db.open()

  expect(await db.places.toArray()).toEqual(currentDatabase.places)
  expect(await db.ideas.toArray()).toEqual(currentDatabase.ideas)
  expect((await db.categories.toArray()).sort((a, b) => a.order - b.order)).toEqual(currentDatabase.categories)
})
