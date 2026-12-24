import text from '../geo/provinces.json?raw'
import type { Coordinates } from './place'
import { COMMUNITIES, markedProvinces } from './provinces'
import { distinctCities } from './travelStats'
import type { Mark, Trip } from './trip'
import { drawOutline, mercator, type Outlines, type Position } from './worldMap'

const { features } = JSON.parse(text) as Outlines

/** The rings of each province. */
const SHAPES = features.map(({ properties: { code }, geometry }) => (
  { code, rings: geometry.type === 'Point' ? [] : geometry.coordinates.flat() }
))

/** Says whether a point is inside a ring: a line from it to the east crosses the ring an odd number of times. */
function isInside([lng, lat]: Position, ring: Position[]): boolean {
  let inside = false
  for (let i = 1; i < ring.length; i++) {
    const [[lngA, latA], [lngB, latB]] = [ring[i - 1], ring[i]]
    if (latA > lat !== latB > lat && lng < lngA + ((lat - latA) / (latB - latA)) * (lngB - lngA)) inside = !inside
  }
  return inside
}

/**
 * Returns the code of the province where a point of Spain is. The outlines are simplified, so a town
 * on the coast can be out of all of them: it belongs to the nearest one.
 */
export function provinceAt({ lat, lng }: Coordinates): string {
  // A hole is another ring, which makes the number even again.
  const found = SHAPES.find(({ rings }) => rings.filter((ring) => isInside([lng, lat], ring)).length % 2 === 1)
  if (found) return found.code

  const narrowing = Math.cos((lat * Math.PI) / 180)
  const distances = SHAPES.map(({ code, rings }) => ({
    code, distance: Math.min(...rings.flat().map(([x, y]) => Math.hypot((x - lng) * narrowing, y - lat))),
  }))
  return distances.reduce((nearest, other) => (other.distance < nearest.distance ? other : nearest)).code
}

/** Returns the codes of the provinces of the cities of the trips. */
export function provincesOfTrips(trips: Trip[]): Set<string> {
  return new Set(distinctCities(trips)
    .filter(({ country }) => country === 'ES')
    .map(({ province, location }) => province ?? provinceAt(location)))
}

/** How much of Spain has been visited. */
export interface SpainStats {
  /** Codes of the provinces visited, with Ceuta and Melilla. */
  visited: Set<string>
  /** Provinces and communities visited, without Ceuta nor Melilla. */
  provinces: number
  communities: number
}

/** Works out which provinces have been visited, in a trip or marked by hand. */
export function summarizeSpain(trips: Trip[], marks: Mark[]): SpainStats {
  const visited = new Set([...provincesOfTrips(trips), ...markedProvinces(marks)])
  const counts = COMMUNITIES.filter((community) => community.counts)
    .map(({ provinces }) => provinces.filter(({ code }) => visited.has(code)).length)
  return {
    visited,
    provinces: counts.reduce((sum, count) => sum + count, 0),
    communities: counts.filter((count) => count > 0).length,
  }
}

/** Degrees that the Canary Islands move to the north-east, to be seen beside the rest. */
const CANARIES = { codes: ['ES-GC', 'ES-TF'], lng: 5.2, lat: 7.3 }

/** What the map of Spain shows, in degrees. */
const BOX = { west: -13.2, east: 4.6, south: 34.7, north: 44 }

/** Units of the drawing for each degree of longitude: the rounding of the outlines cannot be seen. */
const SCALE = 100

/** Size of the map of Spain. */
export const SPAIN_SIZE = {
  width: Math.round((BOX.east - BOX.west) * SCALE),
  height: Math.round((mercator(BOX.north) - mercator(BOX.south)) * SCALE),
}

/** Returns the outline of each province as an SVG path. */
export function drawProvinces(): { code: string; path: string }[] {
  return features.map(({ properties: { code }, geometry }) => {
    const moved = CANARIES.codes.includes(code) ? CANARIES : { lng: 0, lat: 0 }
    return {
      code,
      path: drawOutline(geometry, ([lng, lat]) => (
        [(lng + moved.lng - BOX.west) * SCALE, (mercator(BOX.north) - mercator(lat + moved.lat)) * SCALE]
      )),
    }
  })
}
