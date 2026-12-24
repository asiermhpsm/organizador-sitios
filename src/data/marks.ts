import type { Mark } from '../domain/trip'
import { db } from './database'

/** Marks a country or a province by hand, in place of its previous mark, or removes it without a state. */
export async function setMark(id: string, state?: Mark['state']): Promise<void> {
  if (state) await db.marks.put({ id, state, updatedAt: Date.now() })
  else await db.marks.delete(id)
}
