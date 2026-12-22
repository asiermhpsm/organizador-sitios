import { afterEach, expect, test } from 'vitest'
import oldDatabase from '../../tests/fixtures/database-v1.json'
import { INITIAL_CATEGORIES } from '../domain/category'
import { db } from './database'

afterEach(async () => { await db.delete() })

/** Creates the database as version 1 of the app did, without using the current code. */
function createDatabaseV1(): Promise<void> {
  return new Promise((resolve, reject) => {
    // Dexie multiplies its versions by 10.
    const request = indexedDB.open('rincones', 10)
    request.onupgradeneeded = () => {
      for (const [name, rows] of Object.entries(oldDatabase)) {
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
  expect(await db.categories.orderBy('id').count()).toBe(12)
  expect((await db.categories.toArray()).sort((a, b) => a.order - b.order)).toEqual(INITIAL_CATEGORIES)
})

test('opens a version 1 database without losing or adding anything', async () => {
  await createDatabaseV1()

  await db.open()

  expect(await db.places.toArray()).toEqual(oldDatabase.places)
  expect((await db.categories.toArray()).sort((a, b) => a.order - b.order)).toEqual(oldDatabase.categories)
})
