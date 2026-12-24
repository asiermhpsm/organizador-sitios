import type { PhotoChange } from '../domain/photo'
import type { Rating } from '../domain/place'
import type { Trip, TripData } from '../domain/trip'
import { db } from './database'
import { deletePhotos, savePhotos } from './photos'

/** Saves a new trip with its cover photo and returns its id. */
export async function addTrip(data: TripData, photos?: PhotoChange): Promise<string> {
  const now = Date.now()
  const id = crypto.randomUUID()
  await db.transaction('rw', db.trips, db.photos, db.thumbnails, async () => {
    await db.trips.add({ ...data, id, createdAt: now, updatedAt: now, ...await savePhotos([], photos) })
  })
  return id
}

/** Replaces everything the user wrote about a trip. Its photo only changes if it is given. */
export async function updateTrip(id: string, data: TripData, photos?: PhotoChange): Promise<void> {
  await db.transaction('rw', db.trips, db.photos, db.thumbnails, async () => {
    const { createdAt, placeIds, photos: saved = [] } = await getTrip(id)
    await db.trips.put({
      ...data,
      id,
      createdAt,
      updatedAt: Date.now(),
      ...(placeIds && { placeIds }),
      ...await savePhotos(saved, photos),
    })
  })
}

/** Changes the rating of a trip; undefined removes it. */
export async function setTripRating(id: string, rating: Rating | undefined): Promise<void> {
  await db.transaction('rw', db.trips, async () => {
    await getTrip(id)
    await db.trips.update(id, { rating, updatedAt: Date.now() })
  })
}

/** Changes the places visited in a trip. Those that are added are marked as visited; those removed stay as they are. */
export async function setTripPlaces(id: string, placeIds: string[]): Promise<void> {
  await db.transaction('rw', db.trips, db.places, async () => {
    const trip = await getTrip(id)
    const updatedAt = Date.now()
    const added = placeIds.filter((placeId) => !trip.placeIds?.includes(placeId))
    await db.trips.update(id, { placeIds: placeIds.length > 0 ? placeIds : undefined, updatedAt })
    await db.places.where('id').anyOf(added).and(({ visited }) => !visited).modify({ visited: true, updatedAt })
  })
}

/** Deletes a trip and its photo for good. */
export async function deleteTrip(id: string): Promise<void> {
  await db.transaction('rw', db.trips, db.photos, db.thumbnails, async () => {
    await deletePhotos((await db.trips.get(id))?.photos)
    await db.trips.delete(id)
  })
}

async function getTrip(id: string): Promise<Trip> {
  const trip = await db.trips.get(id)
  if (!trip) throw new Error(`Trip ${id} does not exist`)
  return trip
}
