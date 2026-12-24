import { db } from './database'

/** Marks a country as visited by hand, or removes its mark. */
export async function markCountry(code: string, visited: boolean): Promise<void> {
  if (visited) await db.marks.put({ id: code, state: 'visited', updatedAt: Date.now() })
  else await db.marks.delete(code)
}
