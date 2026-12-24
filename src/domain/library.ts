import { findCategoryByName, nextCategoryOrder, sortCategories, type Category } from './category'
import type { Idea } from './idea'
import type { Counts } from './describe'
import { photoIds } from './photo'
import type { Place } from './place'
import { isProvince } from './provinces'
import type { City, Mark, Trip } from './trip'

/** Everything saved. */
export interface Library {
  places: Place[]
  ideas: Idea[]
  categories: Category[]
  trips: Trip[]
  /** Countries, and provinces of Spain, marked by hand. */
  marks: Mark[]
  /** City where the user lives. */
  home?: City
}

/** Counts everything saved. */
export function countLibrary({ places, ideas, trips, marks }: Library): Counts {
  const provinces = marks.filter(({ id }) => isProvince(id)).length
  return {
    places: places.length,
    ideas: ideas.length,
    trips: trips.length,
    marks: marks.length - provinces,
    provinces,
    photos: photoIds([...places, ...ideas, ...trips]).length,
  }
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

/** Field of the city where the user lives, absent if it is not known. */
export const withHome = (home: City | undefined): Pick<Library, 'home'> => (home ? { home } : {})

/**
 * Adds to the current data what only the copy has. If both have a place, an idea, a trip or a
 * mark, the one changed last stays.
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
    trips: mergeLatest(current.trips, copy.trips),
    marks: mergeLatest(current.marks, copy.marks),
    ...withHome(current.home ?? copy.home),
  }
}
