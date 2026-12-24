import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/database'
import { sortCategories } from '../domain/category'
import type { Library } from '../domain/library'

/**
 * Returns the saved data and keeps it up to date. Undefined while it loads.
 * It is loaded whole because it is small and is filtered in memory.
 */
export function useLibrary(): Library | 'error' | undefined {
  return useLiveQuery(async () => {
    try {
      const [places, ideas, categories] = await Promise.all([
        db.places.toArray(),
        db.ideas.toArray(),
        db.categories.toArray(),
      ])
      return { places, ideas, categories: sortCategories(categories) }
    } catch {
      return 'error'
    }
  })
}
