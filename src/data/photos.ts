import type { Bytes, Photo, PhotoChange } from '../domain/photo'
import { db } from './database'

/**
 * Leaves only the given photos of a place or an idea, and returns the field to save in it.
 * It must run in the same transaction that saves the place or the idea.
 * @param saved The photos that it had, which are kept if no change is given.
 */
export async function savePhotos(saved: string[], change?: PhotoChange): Promise<{ photos?: string[] }> {
  const ids = change ? change.ids : saved
  if (change) {
    const added = change.added.filter(({ id }) => ids.includes(id))
    if (!ids.every((id) => saved.includes(id) || added.some((photo) => photo.id === id))) {
      throw new Error('A photo does not exist')
    }
    await deletePhotos(saved.filter((id) => !ids.includes(id)))
    await putPhotos(added)
  }
  return ids.length > 0 ? { photos: ids } : {}
}

/** Writes photos with their thumbnails. */
export async function putPhotos(photos: Photo[]): Promise<void> {
  await db.photos.bulkPut(photos.map(({ id, image }) => ({ id, bytes: image })))
  await db.thumbnails.bulkPut(photos.map(({ id, thumbnail }) => ({ id, bytes: thumbnail })))
}

/** Deletes photos with their thumbnails. */
export async function deletePhotos(ids: string[] = []): Promise<void> {
  await db.photos.bulkDelete(ids)
  await db.thumbnails.bulkDelete(ids)
}

/** Reads one photo, without its thumbnail. */
export async function readImage(id: string): Promise<Bytes> {
  const image = await db.photos.get(id)
  if (!image) throw new Error(`Photo ${id} does not exist`)
  return image.bytes
}

/** Reads photos with their thumbnails. */
export async function readPhotos(ids: string[]): Promise<Photo[]> {
  const [images, thumbnails] = await Promise.all([db.photos.bulkGet(ids), db.thumbnails.bulkGet(ids)])
  return ids.map((id, i) => {
    const image = images[i]
    const thumbnail = thumbnails[i]
    if (!image || !thumbnail) throw new Error(`Photo ${id} does not exist`)
    return { id, image: image.bytes, thumbnail: thumbnail.bytes }
  })
}
