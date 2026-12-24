import { useLiveQuery } from 'dexie-react-hooks'
import { readLibrary } from '../data/library'
import { sortCategories } from '../domain/category'
import type { Library } from '../domain/library'

/**
 * Returns the saved data and keeps it up to date. Undefined while it loads.
 * It is loaded whole because it is small and is filtered in memory.
 */
export function useLibrary(): Library | 'error' | undefined {
  return useLiveQuery(async () => {
    try {
      const library = await readLibrary()
      return { ...library, categories: sortCategories(library.categories) }
    } catch {
      return 'error'
    }
  })
}
