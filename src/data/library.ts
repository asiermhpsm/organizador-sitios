import type { Backup } from '../domain/backup'
import { mergeLibraries, withHome, type Library } from '../domain/library'
import { photoIds, withPhotosOf } from '../domain/photo'
import { db } from './database'
import { deletePhotos, putPhotos } from './photos'

/** Reads everything saved, except the photos. */
export async function readLibrary(): Promise<Library> {
  const [places, ideas, categories, trips, marks, home] = await Promise.all([
    db.places.toArray(),
    db.ideas.toArray(),
    db.categories.toArray(),
    db.trips.toArray(),
    db.marks.toArray(),
    db.settings.get('home'),
  ])
  return { places, ideas, categories, trips, marks, ...withHome(home?.city) }
}

/**
 * Puts a copy in place of the current data, or merges both. If anything fails, nothing changes.
 * A copy without photos says nothing about them: its places, ideas and trips keep the ones they have now.
 */
export async function restoreLibrary(backup: Omit<Backup, 'createdAt'>, mode: 'replace' | 'merge'): Promise<void> {
  const { places, ideas, categories, trips, marks, home, photos } = backup
  const tables = [db.places, db.ideas, db.categories, db.trips, db.marks, db.settings, db.photos, db.thumbnails]
  await db.transaction('rw', tables, async () => {
    const current = await readLibrary()
    const others = { categories, marks, ...withHome(home) }
    const copy: Library = photos
      ? { places, ideas, trips, ...others }
      : {
          places: withPhotosOf(places, current.places),
          ideas: withPhotosOf(ideas, current.ideas),
          trips: withPhotosOf(trips, current.trips),
          ...others,
        }
    const result = mode === 'replace' ? copy : mergeLibraries(current, copy)
    await db.places.clear()
    await db.ideas.clear()
    await db.categories.clear()
    await db.trips.clear()
    await db.marks.clear()
    await db.settings.clear()
    await db.places.bulkAdd(result.places)
    await db.ideas.bulkAdd(result.ideas)
    await db.categories.bulkAdd(result.categories)
    await db.trips.bulkAdd(result.trips)
    await db.marks.bulkAdd(result.marks)
    if (result.home) await db.settings.add({ id: 'home', city: result.home })

    const used = new Set(photoIds([...result.places, ...result.ideas, ...result.trips]))
    await putPhotos((photos ?? []).filter(({ id }) => used.has(id)))
    await deletePhotos((await db.photos.toCollection().primaryKeys()).filter((id) => !used.has(id)))
  })
}
