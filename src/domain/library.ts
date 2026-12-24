import { findCategoryByName, nextCategoryOrder, sortCategories, type Category } from './category'
import type { Idea } from './idea'
import type { Place } from './place'

/** Everything saved. */
export interface Library {
  places: Place[]
  ideas: Idea[]
  categories: Category[]
}

/** Joins two lists. If both have an element, the one changed last stays, or the current one if they tie. */
function mergeLatest<T extends { id: string; updatedAt: number }>(current: T[], copy: T[]): T[] {
  const merged = new Map(current.map((item) => [item.id, item]))
  for (const item of copy) {
    const saved = merged.get(item.id)
    if (!saved || saved.updatedAt < item.updatedAt) merged.set(item.id, item)
  }
  return [...merged.values()]
}

/**
 * Adds to the current data what only the copy has. If both have a place or an idea, the one
 * changed last stays.
 * The current categories are kept, and those with the same name are joined.
 */
export function mergeLibraries(current: Library, copy: Library): Library {
  const categories = [...current.categories]
  const joined = new Map<string, string>()
  for (const category of sortCategories(copy.categories)) {
    if (categories.some(({ id }) => id === category.id)) continue
    const sameName = findCategoryByName(categories, category.name)
    if (sameName) joined.set(category.id, sameName.id)
    else categories.push({ ...category, order: nextCategoryOrder(categories) })
  }

  const copiedPlaces = copy.places.map((place) => (
    { ...place, categoryId: joined.get(place.categoryId) ?? place.categoryId }
  ))
  return {
    places: mergeLatest(current.places, copiedPlaces),
    ideas: mergeLatest(current.ideas, copy.ideas),
    categories,
  }
}
