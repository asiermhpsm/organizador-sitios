import type { Backup } from '../domain/backup'
import { mergeLibraries, type Library } from '../domain/library'
import { photoIds, withPhotosOf } from '../domain/photo'
import { db } from './database'
import { deletePhotos, putPhotos } from './photos'

/**
 * Puts a copy in place of the current data, or merges both. If anything fails, nothing changes.
 * A copy without photos says nothing about them: its places and ideas keep the ones they have now.
 */
export async function restoreLibrary(backup: Omit<Backup, 'createdAt'>, mode: 'replace' | 'merge'): Promise<void> {
  const { places, ideas, categories, photos } = backup
  await db.transaction('rw', [db.places, db.ideas, db.categories, db.photos, db.thumbnails], async () => {
    const current: Library = {
      places: await db.places.toArray(),
      ideas: await db.ideas.toArray(),
      categories: await db.categories.toArray(),
    }
    const copy: Library = photos
      ? { places, ideas, categories }
      : { places: withPhotosOf(places, current.places), ideas: withPhotosOf(ideas, current.ideas), categories }
    const result = mode === 'replace' ? copy : mergeLibraries(current, copy)
    await db.places.clear()
    await db.ideas.clear()
    await db.categories.clear()
    await db.places.bulkAdd(result.places)
    await db.ideas.bulkAdd(result.ideas)
    await db.categories.bulkAdd(result.categories)

    const used = new Set(photoIds([...result.places, ...result.ideas]))
    await putPhotos((photos ?? []).filter(({ id }) => used.has(id)))
    await deletePhotos((await db.photos.toCollection().primaryKeys()).filter((id) => !used.has(id)))
  })
}
