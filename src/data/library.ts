import { mergeLibraries, type Library } from '../domain/library'
import { db } from './database'

/** Puts a copy in place of the current data, or merges both. If anything fails, nothing changes. */
export async function restoreLibrary({ places, categories }: Library, mode: 'replace' | 'merge'): Promise<void> {
  await db.transaction('rw', db.places, db.categories, async () => {
    const copy = { places, categories }
    const result = mode === 'replace'
      ? copy
      : mergeLibraries({ places: await db.places.toArray(), categories: await db.categories.toArray() }, copy)
    await db.places.clear()
    await db.categories.clear()
    await db.places.bulkAdd(result.places)
    await db.categories.bulkAdd(result.categories)
  })
}
