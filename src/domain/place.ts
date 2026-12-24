/** Position in decimal degrees. */
export interface Coordinates {
  lat: number
  lng: number
}

/** One of the locations of a place. */
export interface PlaceLocation extends Coordinates {
  /** What the user calls it, for example its neighbourhood or its address. */
  label?: string
}

export type Price = 1 | 2 | 3 | 4
export type Rating = 1 | 2 | 3 | 4 | 5
export type Setting = 'indoor' | 'outdoor'
export type RouteDifficulty = 'easy' | 'moderate' | 'hard'

/** Period when a temporary place exists. Dates are `YYYY-MM-DD`; `yearly` repeats them every year. */
export interface PlaceDates {
  start?: string
  end?: string
  yearly: boolean
}

/** What the user writes about a place. An absent optional field means "no data". */
export interface PlaceData {
  name: string
  categoryId: string
  tags: string[]
  visited: boolean
  location?: PlaceLocation
  /** The others, if there are several. Never without `location`, which is the first one. */
  moreLocations?: PlaceLocation[]
  price?: Price
  rating?: Rating
  setting?: Setting
  needsBooking?: boolean
  cuisine?: string
  routeKm?: number
  routeDifficulty?: RouteDifficulty
  dates?: PlaceDates
  website?: string
  notes?: string
}

/** Saved place. Times are milliseconds since 1970. */
export interface Place extends PlaceData {
  id: string
  /** Ids of its photos, the main one first. Absent without photos. */
  photos?: string[]
  createdAt: number
  updatedAt: number
}

/** Returns all the locations of a place, or the one of an idea, in the order in which they were added. */
export function locationsOf(
  { location, moreLocations = [] }: Pick<PlaceData, 'location' | 'moreLocations'>,
): PlaceLocation[] {
  return location ? [location, ...moreLocations] : []
}

/** Returns the fields of a place with these locations. */
export function toLocationFields(locations: PlaceLocation[]): Pick<PlaceData, 'location' | 'moreLocations'> {
  return {
    ...(locations.length > 0 && { location: locations[0] }),
    ...(locations.length > 1 && { moreLocations: locations.slice(1) }),
  }
}

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true })

/** Returns the places, or anything with a name, in alphabetical order. */
export function sortByName<T extends { name: string }>(places: T[]): T[] {
  return [...places].sort((a, b) => collator.compare(a.name, b.name))
}
