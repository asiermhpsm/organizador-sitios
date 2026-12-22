import { findCategory, type Category } from './category'
import type { Place } from './place'
import { normalizeText } from './text'

/**
 * Returns the places that contain every written word in their name, category, cuisine or tags,
 * in the same order.
 */
export function searchPlaces(places: Place[], categories: Category[], query: string): Place[] {
  const words = normalizeText(query).split(/\s/)
  return places.filter(({ name, categoryId, cuisine, tags }) => {
    const content = normalizeText([name, findCategory(categories, categoryId).name, cuisine, ...tags].join(' '))
    return words.every((word) => content.includes(word))
  })
}
