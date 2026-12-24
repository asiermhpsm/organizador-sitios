import type { City } from '../domain/trip'
import { db } from './database'

/** Saves the city where the user lives, in place of the previous one. */
export async function setHome(city: City): Promise<void> {
  await db.settings.put({ id: 'home', city })
}
