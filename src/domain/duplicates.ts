import { nearestFirst } from './distance'
import { locationsOf, sortByName, type Place, type PlaceLocation } from './place'
import { toKey } from './text'

/**
 * Two locations closer than this can be the same one: the coordinates of Google Maps, those of the search by
 * name and those of the phone are not exactly equal.
 */
const SAME_SPOT_METRES = 200

const MAX_SIMILAR = 3

/** Saved place that may be the one being written. */
export interface SimilarPlace {
  place: Place
  /** Metres between their nearest locations, if both have any. */
  distance?: number
  /** Whether what is being written can be another location of it: it has the same name and is somewhere else. */
  isBranch: boolean
}

/** Says whether all the words of a name are in the other one, for example "Luna" and "Café Luna". */
function shareWords(a: string, b: string): boolean {
  const [some, others] = [a.split(' '), b.split(' ')]
  return some.every((word) => others.includes(word)) || others.every((word) => some.includes(word))
}

/** Metres between the nearest locations of two places. */
function distanceBetweenPlaces(some: PlaceLocation[], others: PlaceLocation[]): number | undefined {
  const distances = some.flatMap((location) => nearestFirst(others, location)[0]?.distance ?? [])
  return distances.length > 0 ? Math.min(...distances) : undefined
}

/**
 * Returns the saved places that may be the one being written: those with its name, wherever they are, and those
 * with a similar name in the same spot. The ones with its name go first, and then the nearest ones.
 */
export function findSimilar(places: Place[], name: string, locations: PlaceLocation[]): SimilarPlace[] {
  const written = toKey(name)
  if (!written) return []
  return sortByName(places)
    .flatMap((place) => {
      const saved = toKey(place.name)
      const hasSameName = saved === written
      if (!saved || (!hasSameName && !shareWords(saved, written))) return []
      const distance = distanceBetweenPlaces(locations, locationsOf(place))
      const isInSameSpot = distance !== undefined && distance < SAME_SPOT_METRES
      if (!hasSameName && !isInSameSpot) return []
      const isBranch = hasSameName && locations.length > 0 && !isInSameSpot
      return { hasSameName, similar: { place, isBranch, ...(distance !== undefined && { distance }) } }
    })
    .sort((a, b) => Number(b.hasSameName) - Number(a.hasSameName)
      // Two unknown distances give NaN, which keeps their order.
      || (a.similar.distance ?? Infinity) - (b.similar.distance ?? Infinity))
    .slice(0, MAX_SIMILAR)
    .map(({ similar }) => similar)
}
