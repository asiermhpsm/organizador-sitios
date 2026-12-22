import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/database'
import type { Category } from '../domain/category'
import type { Place } from '../domain/place'

/** Everything saved. It is loaded whole because it is small and is filtered in memory. */
export interface Library {
  places: Place[]
  categories: Category[]
}

/** Returns the saved data and keeps it up to date. Undefined while it loads. */
export function useLibrary(): Library | 'error' | undefined {
  return useLiveQuery(async () => {
    try {
      const [places, categories] = await Promise.all([db.places.toArray(), db.categories.toArray()])
      return { places, categories: categories.sort((a, b) => a.order - b.order) }
    } catch {
      return 'error'
    }
  })
}
