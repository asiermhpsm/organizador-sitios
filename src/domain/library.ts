import { findCategoryByName, nextCategoryOrder, sortCategories, type Category } from './category'
import type { Place } from './place'

/** Everything saved. */
export interface Library {
  places: Place[]
  categories: Category[]
}

/**
 * Adds to the current data what only the copy has. If both have a place, the one changed last stays.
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

  const places = new Map(current.places.map((place) => [place.id, place]))
  for (const place of copy.places) {
    const saved = places.get(place.id)
    if (saved && saved.updatedAt >= place.updatedAt) continue
    places.set(place.id, { ...place, categoryId: joined.get(place.categoryId) ?? place.categoryId })
  }
  return { places: [...places.values()], categories }
}
