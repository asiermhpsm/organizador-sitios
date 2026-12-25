import { fitView, type MapView, type Size } from './map'
import type { Coordinates } from './place'

export type Position = [lng: number, lat: number]

/** Shape of each country, as `scripts/geography.py` writes it. One without an outline is a point. */
export interface Outlines {
  type: 'FeatureCollection'
  features: {
    type: 'Feature'
    properties: { code: string }
    geometry: { type: 'MultiPolygon'; coordinates: Position[][][] } | { type: 'Point'; coordinates: Position }
  }[]
}

type Geometry = Outlines['features'][number]['geometry']

/** A small country is seen with what surrounds it. */
const MAX_COUNTRY_ZOOM = 6

/** Beyond this latitude, nearer to the poles, the flat map would have no end. */
const MAX_LATITUDE = 85

/** What the flat map of the world shows: the ends without countries are left out. */
export const WORLD = { west: -179, east: 179, south: -56, north: 79.5 }

/** Half of the side of what is drawn for a country without an outline. */
const POINT_SIDE = 1.5

/** Pixels between the country and the border of the map. */
const COUNTRY_MARGIN = 20

/** Returns the view where a country is seen whole, even if it crosses the 180 meridian. */
export function countryView({ features }: Outlines, code: string, size: Size): MapView {
  const points: Coordinates[] = features
    .filter(({ properties }) => properties.code === code)
    .flatMap(({ geometry }) => (geometry.type === 'Point' ? [geometry.coordinates] : geometry.coordinates.flat(2)))
    .map(([lng, lat]) => ({ lat, lng }))
  return fitView(points, size, MAX_COUNTRY_ZOOM, COUNTRY_MARGIN)
}

/** Says whether a point is inside a ring: a line from it to the east crosses the ring an odd number of times. */
function isInside({ lat, lng }: Coordinates, ring: Position[]): boolean {
  let inside = false
  for (let i = 1; i < ring.length; i++) {
    const [[lngA, latA], [lngB, latB]] = [ring[i - 1], ring[i]]
    if (latA > lat !== latB > lat && lng < lngA + ((lat - latA) / (latB - latA)) * (lngB - lngA)) inside = !inside
  }
  return inside
}

/**
 * Returns the code of the shape where a point is. The outlines are simplified, so a town on the coast can be out of all
 * of them: it belongs to the nearest one.
 */
export function shapeAt({ features }: Outlines, point: Coordinates): string {
  const shapes = features.map(({ properties: { code }, geometry }) => (
    { code, rings: geometry.type === 'Point' ? [[geometry.coordinates]] : geometry.coordinates.flat() }
  ))
  // A hole is another ring, which makes the number even again.
  const found = shapes.find(({ rings }) => rings.filter((ring) => isInside(point, ring)).length % 2 === 1)
  if (found) return found.code

  const narrowing = Math.cos((point.lat * Math.PI) / 180)
  const distances = shapes.map(({ code, rings }) => ({
    code,
    distance: rings.flat().reduce((least, [lng, lat]) => (
      Math.min(least, Math.hypot((lng - point.lng) * narrowing, lat - point.lat))
    ), Infinity),
  }))
  return distances.reduce((nearest, other) => (other.distance < nearest.distance ? other : nearest)).code
}

/** Returns how high a latitude is in a flat map, in the same units as the degrees of longitude. */
export function mercator(latitude: number): number {
  const limited = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latitude))
  return (Math.log(Math.tan(Math.PI / 4 + (limited * Math.PI) / 360)) * 180) / Math.PI
}

/**
 * Returns a shape as an SVG path, which can also be drawn on a canvas.
 * @param place Says where each point goes.
 */
export function drawOutline(geometry: Geometry, place: (position: Position) => [x: number, y: number]): string {
  if (geometry.type === 'Point') {
    const [x, y] = place(geometry.coordinates).map((value) => value - POINT_SIDE)
    return `M${x.toFixed(1)} ${y.toFixed(1)}h${String(POINT_SIDE * 2)}v${String(POINT_SIDE * 2)}h-${String(POINT_SIDE * 2)}Z`
  }
  return geometry.coordinates.flat()
    .map((ring) => `M${ring.map((position) => place(position).map((value) => value.toFixed(1)).join(' ')).join('L')}Z`)
    .join('')
}

/** Returns the flat map of the world with this width: how high it is, and the path of each country. */
export function drawWorld({ features }: Outlines, width: number): { height: number; countries: { code: string; path: string }[] } {
  const scale = width / (WORLD.east - WORLD.west)
  const top = mercator(WORLD.north)
  return {
    height: Math.round((top - mercator(WORLD.south)) * scale),
    countries: features.map(({ properties: { code }, geometry }) => ({
      code, path: drawOutline(geometry, ([lng, lat]) => [(lng - WORLD.west) * scale, (top - mercator(lat)) * scale]),
    })),
  }
}
