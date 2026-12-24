import type { Page } from '@playwright/test'
import oldDatabase from '../fixtures/database-v1.json' with { type: 'json' }

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1)

/** What the phone had with version 1, in the order in which a database returns it. */
export const OLD_DATABASE = {
  places: oldDatabase.places.toSorted(byId),
  categories: oldDatabase.categories.toSorted(byId),
}

/** Leaves the phone as version 1 of the app did, with its places and categories, before opening the app. */
export async function createOldDatabase(page: Page): Promise<void> {
  // A file of the same site that does not open the app.
  await page.goto('icon-192.png')
  await page.evaluate((content) => new Promise<void>((resolve, reject) => {
    // Dexie multiplies its versions by 10.
    const request = indexedDB.open('rincones', 10)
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
  }), oldDatabase)
}

/** Everything saved in the phone, read without the code of the app. */
export function readDatabase(page: Page): Promise<Record<string, object[]>> {
  return page.evaluate(() => new Promise<Record<string, object[]>>((resolve, reject) => {
    const request = indexedDB.open('rincones')
    request.onerror = () => { reject(new Error('The database did not open')) }
    request.onsuccess = () => {
      const names = ['places', 'ideas', 'categories']
      const transaction = request.result.transaction(names)
      const content: Record<string, object[]> = {}
      for (const name of names) {
        const rows = transaction.objectStore(name).getAll() as IDBRequest<object[]>
        rows.onsuccess = () => { content[name] = rows.result }
      }
      transaction.oncomplete = () => {
        request.result.close()
        resolve(content)
      }
    }
  }))
}
