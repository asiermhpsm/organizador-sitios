import { locationsOf, sortByName, type Coordinates, type PlaceLocation } from './place'

const EARTH_RADIUS_METRES = 6_371_009

const toRadians = (degrees: number) => (degrees * Math.PI) / 180

/** Metres in a straight line between two points (haversine formula). */
export function distanceBetween(a: Coordinates, b: Coordinates): number {
  const lat = Math.sin(toRadians(b.lat - a.lat) / 2)
  const lng = Math.sin(toRadians(b.lng - a.lng) / 2)
  const h = lat ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * lng ** 2
  // Rounding can take h slightly over 1 between opposite points.
  return 2 * EARTH_RADIUS_METRES * Math.asin(Math.sqrt(Math.min(1, h)))
}

/** Writes a distance with sensible precision: "350 m", "1,2 km" or "15 km". */
export function formatDistance(metres: number): string {
  const tens = Math.round(metres / 10) * 10
  if (tens < 1000) return `${String(tens)} m`
  const km = metres / 1000
  const decimals = km < 9.95 ? 1 : 0
  return `${km.toLocaleString('es', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} km`
}

/** A location with its distance in metres, absent when the position is unknown. */
export interface NearbyLocation {
  location: PlaceLocation
  distance?: number
}

/** Returns the locations from nearest to farthest, or in the same order when the position is unknown. */
export function nearestFirst(locations: PlaceLocation[], position: Coordinates | undefined): NearbyLocation[] {
  if (!position) return locations.map((location) => ({ location }))
  return locations
    .map((location) => ({ location, distance: distanceBetween(position, location) }))
    .sort((a, b) => a.distance - b.distance)
}

/** Place, or idea with a shop, with its distance in metres, absent when it cannot be known. */
export interface NearbyPlace<T> {
  place: T
  distance?: number
}

/**
 * Returns the places from nearest to farthest, each one by its nearest location. Those without a location go last, by name,
 * and so do all of them when the position is unknown.
 */
export function sortByDistance<T extends { name: string; location?: Coordinates; moreLocations?: Coordinates[] }>(
  places: T[],
  position: Coordinates | undefined,
): NearbyPlace<T>[] {
  return sortByName(places)
    .map((place) => ({
      place,
      distance: nearestFirst(locationsOf(place), position).at(0)?.distance,
    }))
    // Two unknown distances give NaN, which keeps their order.
    .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))
}
