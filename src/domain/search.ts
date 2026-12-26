import { findCategory, type Category } from './category'
import { sortByName, type Place } from './place'
import { normalizeText, toKey } from './text'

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

const MAX_SAVED = 5

/** Returns the first places whose name contains every written word, in alphabetical order. */
export function findByName(places: Place[], text: string): Place[] {
  const words = toKey(text).split(' ')
  if (!words[0]) return []
  return sortByName(places)
    .filter(({ name }) => {
      const key = toKey(name)
      return words.every((word) => key.includes(word))
    })
    .slice(0, MAX_SAVED)
}
