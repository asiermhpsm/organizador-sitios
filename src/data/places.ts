import type { PhotoChange } from '../domain/photo'
import { locationsOf, toLocationFields, type Place, type PlaceData, type PlaceLocation, type Rating } from '../domain/place'
import { db } from './database'
import { deletePhotos, savePhotos } from './photos'

/** Saves a new place with its photos and returns its id. */
export async function addPlace(data: PlaceData, photos?: PhotoChange): Promise<string> {
  const now = Date.now()
  const id = crypto.randomUUID()
  await db.transaction('rw', db.places, db.photos, db.thumbnails, async () => {
    await db.places.add({ ...data, id, createdAt: now, updatedAt: now, ...await savePhotos([], photos) })
  })
  return id
}

/** Replaces everything the user wrote about a place. Its photos only change if they are given. */
export async function updatePlace(id: string, data: PlaceData, photos?: PhotoChange): Promise<void> {
  await db.transaction('rw', db.places, db.photos, db.thumbnails, async () => {
    const { createdAt, photos: saved = [] } = await getPlace(id)
    await db.places.put({ ...data, id, createdAt, updatedAt: Date.now(), ...await savePhotos(saved, photos) })
  })
}

/** Marks a place as visited or pending. */
export async function setVisited(id: string, visited: boolean): Promise<void> {
  await change(id, { visited })
}

/** Changes the rating of a place; undefined removes it. */
export async function setRating(id: string, rating: Rating | undefined): Promise<void> {
  await change(id, { rating })
}

/** Adds more locations to a place. */
export async function addLocations(id: string, locations: PlaceLocation[]): Promise<void> {
  await db.transaction('rw', db.places, async () => {
    const saved = locationsOf(await getPlace(id))
    await change(id, toLocationFields([...saved, ...locations]))
  })
}

/** Deletes a place and its photos for good, and removes it from its trips. */
export async function deletePlace(id: string): Promise<void> {
  await db.transaction('rw', db.places, db.trips, db.photos, db.thumbnails, async () => {
    await deletePhotos((await db.places.get(id))?.photos)
    await db.places.delete(id)
    await db.trips.filter(({ placeIds }) => placeIds?.includes(id) ?? false).modify((trip) => {
      const others = trip.placeIds?.filter((placeId) => placeId !== id) ?? []
      if (others.length > 0) trip.placeIds = others
      else delete trip.placeIds
      trip.updatedAt = Date.now()
    })
  })
}

async function getPlace(id: string): Promise<Place> {
  const place = await db.places.get(id)
  if (!place) throw new Error(`Place ${id} does not exist`)
  return place
}

/** Changes some fields. Dexie deletes those set to undefined. */
async function change(id: string, fields: Partial<PlaceData>): Promise<void> {
  await db.transaction('rw', db.places, async () => {
    await getPlace(id)
    await db.places.update(id, { ...fields, updatedAt: Date.now() })
  })
}
