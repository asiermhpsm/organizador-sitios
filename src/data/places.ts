import type { Place, PlaceData, Rating } from '../domain/place'
import { db } from './database'

/** Saves a new place and returns its id. */
export async function addPlace(data: PlaceData): Promise<string> {
  const now = Date.now()
  const place: Place = { ...data, id: crypto.randomUUID(), createdAt: now, updatedAt: now }
  await db.places.add(place)
  return place.id
}

/** Replaces everything the user wrote about a place. */
export async function updatePlace(id: string, data: PlaceData): Promise<void> {
  await db.transaction('rw', db.places, async () => {
    const saved = await getPlace(id)
    await db.places.put({ ...data, id, createdAt: saved.createdAt, updatedAt: Date.now() })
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

/** Deletes a place for good. */
export async function deletePlace(id: string): Promise<void> {
  await db.places.delete(id)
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
