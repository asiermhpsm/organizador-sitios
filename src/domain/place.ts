/** Position in decimal degrees. */
export interface Coordinates {
  lat: number
  lng: number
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
  location?: Coordinates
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

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true })

/** Returns the places, or anything with a name, in alphabetical order. */
export function sortByName<T extends { name: string }>(places: T[]): T[] {
  return [...places].sort((a, b) => collator.compare(a.name, b.name))
}
