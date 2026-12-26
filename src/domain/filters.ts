import { CUISINE_CATEGORY_ID, findCategory, ROUTE_CATEGORY_ID, type Category } from './category'
import { isAvailable } from './dates'
import type { Place, Price, Rating, RouteDifficulty, Setting } from './place'
import { knownTags } from './tags'
import { normalizeText } from './text'

/** What the user wants to see. An empty list or an absent field does not filter. */
export interface Filters {
  categories: string[]
  prices: Price[]
  cuisines: string[]
  routeDifficulties: RouteDifficulty[]
  tags: string[]
  visited?: boolean
  minRating?: Rating
  setting?: Setting
  needsBooking?: boolean
  maxRouteKm?: number
  availableNow?: true
}

export const NO_FILTERS: Filters = { categories: [], prices: [], cuisines: [], routeDifficulties: [], tags: [] }

/** Returns how many options are chosen. */
export function countFilters(filters: object): number {
  return Object.values(filters).reduce<number>(
    (sum, value: unknown) => sum + (Array.isArray(value) ? value.length : value === undefined ? 0 : 1),
    0,
  )
}

/** Result of filtering, in the original order. */
export interface FilteredPlaces {
  /** Places that meet every filter. */
  matching: Place[]
  /** Places that fail none, but lack the data to know whether they meet some. */
  unknown: Place[]
}

/** true: meets the filter; false: does not; undefined: the data is missing. */
type Check = boolean | undefined

/** Checks one filter against the data of a place. An unused filter is always met. */
export function check<F, V>(filter: F | undefined, value: V | undefined, meets: (filter: F, value: V) => boolean): Check {
  if (filter === undefined || (Array.isArray(filter) && filter.length === 0)) return true
  return value === undefined ? undefined : meets(filter, value)
}

const includes = <T>(chosen: T[], value: T) => chosen.includes(value)
/** Filter of a field with a single value. */
export const equals = <T>(chosen: T, value: T) => chosen === value

/** Separates the places that meet the filters from those without enough data. `day` is today, `YYYY-MM-DD`. */
export function filterPlaces(places: Place[], categories: Category[], filters: Filters, day: string): FilteredPlaces {
  const result: FilteredPlaces = { matching: [], unknown: [] }

  for (const place of places) {
    const categoryId = findCategory(categories, place.categoryId).id
    // Data that a category does not have is not missing: a museum has no cuisine.
    const ifIn = (category: string, passed: Check) => passed ?? (categoryId === category ? undefined : false)
    const checks = [
      check(filters.categories, categoryId, includes),
      check(filters.visited, place.visited, equals),
      check(filters.prices, place.price, includes),
      check(filters.minRating, place.rating, (min, rating) => rating >= min),
      check(filters.setting, place.setting, equals),
      check(filters.needsBooking, place.needsBooking, equals),
      check(filters.availableNow, place.dates ?? {}, () => isAvailable(place.dates, day)),
      check(filters.tags, place.tags.length > 0 ? place.tags : undefined, (chosen, tags) =>
        tags.some((tag) => chosen.includes(tag))),
      ifIn(CUISINE_CATEGORY_ID, check(filters.cuisines, place.cuisine, (chosen, cuisine) =>
        chosen.some((other) => normalizeText(other) === normalizeText(cuisine)))),
      ifIn(ROUTE_CATEGORY_ID, check(filters.routeDifficulties, place.routeDifficulty, includes)),
      ifIn(ROUTE_CATEGORY_ID, check(filters.maxRouteKm, place.routeKm, (max, km) => km <= max)),
    ]
    if (checks.includes(false)) continue
    result[checks.includes(undefined) ? 'unknown' : 'matching'].push(place)
  }
  return result
}

/** Returns the cuisines in use in alphabetical order, once each even if they are written differently. */
export function knownCuisines(places: Pick<Place, 'cuisine'>[]): string[] {
  const cuisines = new Map<string, string>()
  for (const { cuisine } of places) {
    if (cuisine && !cuisines.has(normalizeText(cuisine))) cuisines.set(normalizeText(cuisine), cuisine)
  }
  return [...cuisines.values()].sort((a, b) => a.localeCompare(b, 'es'))
}

/** Options worth offering with the other filters as they are. */
export interface FilterOptions {
  cuisines: string[]
  tags: string[]
  routeDifficulties: RouteDifficulty[]
  /** Whether it makes sense to filter by the length of the route. */
  routeKm: boolean
}

const DIFFICULTIES: RouteDifficulty[] = ['easy', 'moderate', 'hard']

/**
 * Returns the options of the filters that some place left by the other filters has, and the ones already chosen.
 * A filter does not reduce its own options, because several of them add up.
 */
export function availableOptions(places: Place[], categories: Category[], filters: Filters, day: string): FilterOptions {
  /** Places in the list, also those without enough data, if this filter was not used. */
  const without = (key: keyof Filters) => {
    const { matching, unknown } = filterPlaces(places, categories, { ...filters, [key]: NO_FILTERS[key] }, day)
    return [...matching, ...unknown]
  }
  const difficulties = [...filters.routeDifficulties, ...without('routeDifficulties').map((place) => place.routeDifficulty)]

  return {
    // The chosen ones go first to keep their spelling.
    cuisines: knownCuisines([...filters.cuisines.map((cuisine) => ({ cuisine })), ...without('cuisines')]),
    tags: [...new Set([...knownTags(without('tags')), ...filters.tags])],
    routeDifficulties: DIFFICULTIES.filter((difficulty) => difficulties.includes(difficulty)),
    routeKm: filters.maxRouteKm !== undefined || without('maxRouteKm').some(({ routeKm }) => routeKm !== undefined),
  }
}
