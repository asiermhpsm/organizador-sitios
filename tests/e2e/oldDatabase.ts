import type { Page } from '@playwright/test'
import firstDatabase from '../fixtures/database-v1.json' with { type: 'json' }
import secondDatabase from '../fixtures/database-v2.json' with { type: 'json' }
import thirdDatabase from '../fixtures/database-v3.json' with { type: 'json' }

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1)

/** The bytes are written in base64 in the samples, and as a list of numbers here. */
const toBytes = (rows: { id: string; bytes: string }[]) =>
  rows.map(({ id, bytes }) => ({ id, bytes: [...Buffer.from(bytes, 'base64')] })).sort(byId)

/** What the phone had with each version, in the order in which a database returns it. */
export const OLD_DATABASES = {
  1: { places: firstDatabase.places.toSorted(byId), categories: firstDatabase.categories.toSorted(byId) },
  2: {
    places: secondDatabase.places.toSorted(byId),
    ideas: secondDatabase.ideas.toSorted(byId),
    categories: secondDatabase.categories.toSorted(byId),
  },
  3: {
    places: thirdDatabase.places.toSorted(byId),
    ideas: thirdDatabase.ideas.toSorted(byId),
    categories: thirdDatabase.categories.toSorted(byId),
    photos: toBytes(thirdDatabase.photos),
    thumbnails: toBytes(thirdDatabase.thumbnails),
  },
}

/** Leaves the phone as that version of the app did, with what was saved, before opening the app. */
export async function createOldDatabase(page: Page, version: keyof typeof OLD_DATABASES): Promise<void> {
  // A file of the same site that does not open the app.
  await page.goto('icon-192.png')
  await page.evaluate(({ number, content }) => new Promise<void>((resolve, reject) => {
    // Dexie multiplies its versions by 10.
    const request = indexedDB.open('rincones', number * 10)
    request.onupgradeneeded = () => {
      for (const [name, rows] of Object.entries(content)) {
        const store = request.result.createObjectStore(name, { keyPath: 'id' })
        for (const row of rows as object[]) store.add('bytes' in row ? { ...row, bytes: new Uint8Array(row.bytes as number[]) } : row)
      }
    }
    request.onerror = () => { reject(new Error('Could not create the old database')) }
    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
  }), { number: version, content: OLD_DATABASES[version] })
}

/** Everything saved in the phone, read without the code of the app. The photos are returned as lists of bytes. */
export function readDatabase(page: Page): Promise<Record<string, object[]>> {
  return page.evaluate(() => new Promise<Record<string, object[]>>((resolve, reject) => {
    const request = indexedDB.open('rincones')
    request.onerror = () => { reject(new Error('The database did not open')) }
    request.onsuccess = () => {
      const names = ['places', 'ideas', 'categories', 'photos', 'thumbnails', 'trips', 'marks', 'settings']
      const transaction = request.result.transaction(names)
      const content: Record<string, object[]> = {}
      for (const name of names) {
        const rows = transaction.objectStore(name).getAll() as IDBRequest<object[]>
        rows.onsuccess = () => {
          content[name] = rows.result.map((row) => ('bytes' in row ? { ...row, bytes: [...row.bytes as Uint8Array] } : row))
        }
      }
      transaction.oncomplete = () => {
        request.result.close()
        resolve(content)
      }
    }
  }))
}
