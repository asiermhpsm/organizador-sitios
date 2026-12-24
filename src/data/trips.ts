import type { TripData } from '../domain/trip'
import { db } from './database'

/** Saves a new trip and returns its id. */
export async function addTrip(data: TripData): Promise<string> {
  const now = Date.now()
  const id = crypto.randomUUID()
  await db.trips.add({ ...data, id, createdAt: now, updatedAt: now })
  return id
}

/** Replaces everything the user wrote about a trip. */
export async function updateTrip(id: string, data: TripData): Promise<void> {
  await db.transaction('rw', db.trips, async () => {
    if (!await db.trips.get(id)) throw new Error(`Trip ${id} does not exist`)
    // Dexie deletes the fields set to undefined, so those that are no longer written disappear.
    await db.trips.update(id, { name: undefined, dates: undefined, ...data, updatedAt: Date.now() })
  })
}

/** Deletes a trip for good. */
export async function deleteTrip(id: string): Promise<void> {
  await db.trips.delete(id)
}
