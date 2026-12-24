import { formatCoordinates } from './coordinates'
import { countPlaces, describeLocation } from './describe'
import { sortByDistance } from './distance'
import type { FilteredPlaces } from './filters'
import { locationsOf, type Coordinates, type PlaceLocation } from './place'
import { isIdea, type Found, type Spot } from './spot'

/** The map cannot be zoomed in more than this. */
export const MAX_ZOOM = 18

/** Space in pixels that a place needs to be seen and pressed. */
export const PIN_SIZE = 44

/** Side of the whole world in pixels at zoom 0. Each zoom level doubles it. */
const WORLD_SIZE = 512

/** Pixels between the places and the border of the map, where the credits are. */
const MARGIN = 56

/** Zoom to show a single place: its neighbourhood. */
const SINGLE_PLACE_ZOOM = 15

const NEAREST_COUNT = 5

/** Spain, for when there is nothing to show. */
const EMPTY_VIEW: MapView = { center: { lat: 40, lng: -3.7 }, zoom: 4.5 }

/** Place, or idea with a shop, that can be drawn. A place with several locations is drawn once in each. */
export type LocatedPlace = Spot & {
  location: PlaceLocation
  /** Which of its locations it is, if there are several. */
  zone?: string
}

/** Part of the world that is seen. */
export interface MapView {
  center: Coordinates
  zoom: number
}

/** Size in pixels. */
export interface Size {
  width: number
  height: number
}

/** Places drawn as a single one because they would touch each other. */
export interface PlaceGroup {
  places: LocatedPlace[]
  center: Coordinates
}

const isLocated = (place: Spot): place is LocatedPlace => place.location !== undefined

/** Returns the places and the ideas that can be drawn, once for each of their locations. */
export function placesOnMap({ matching, ideas }: Found): LocatedPlace[] {
  return [...matching, ...ideas].filter(isLocated).flatMap((spot): LocatedPlace[] => {
    if (isIdea(spot) || !spot.moreLocations) return [spot]
    return locationsOf(spot).map((location) => (
      { ...spot, location, moreLocations: undefined, zone: describeLocation(location) }
    ))
  })
}

/** Tells apart each of the locations that are drawn. */
export function pinId({ id, location }: LocatedPlace): string {
  return `${id} ${formatCoordinates(location)}`
}

/** Leaves each place only once, in the first of its locations. */
export function withoutRepeated<T>(items: T[], getId: (item: T) => string): T[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const id = getId(item)
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
}

/** Says how many places found are not drawn and why, or nothing when all of them are. */
export function describeMissing({ matching, unknown }: FilteredPlaces): string | undefined {
  const withoutLocation = matching.length - matching.filter(isLocated).length
  const reasons = [
    { count: withoutLocation, reason: 'sin ubicación' },
    { count: unknown.length, reason: 'sin dato para los filtros' },
  ].filter(({ count }) => count > 0)
  if (reasons.length === 0) return undefined
  return `Fuera del mapa: ${reasons
    .map(({ count, reason }, i) => `${i === 0 ? countPlaces(count) : String(count)} ${reason}`)
    .join(' y ')}.`
}

/** Point of the flat map: x grows to the east and y to the south, both from 0 to 1. */
interface Point {
  x: number
  y: number
}

/** Mercator projection, the one used by the map. */
function project({ lat, lng }: Coordinates): Point {
  const sin = Math.sin((lat * Math.PI) / 180)
  // The poles are infinitely far: the map ends a little before them.
  const y = 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)
  return { x: lng / 360 + 0.5, y: Math.min(1, Math.max(0, y)) }
}

function unproject({ x, y }: Point): Coordinates {
  return {
    lat: (Math.atan(Math.sinh((0.5 - y) * 2 * Math.PI)) * 180) / Math.PI,
    lng: (x - Math.floor(x) - 0.5) * 360,
  }
}

/** Shortest way from one x to another, which can cross the 180 meridian. */
const eastwards = (from: number, to: number) => to - from - Math.round(to - from)

/**
 * Returns the zoom used to group places at this one. It changes in steps, so that the groups
 * do not flicker during a gesture, and downwards, so that they never touch each other.
 */
export function groupingZoom(zoom: number): number {
  // The map can stop a hair before the zoom it was asked for.
  return Math.floor(zoom * 2 + 0.01) / 2
}

/** Group in the flat map. The order tells which one was drawn before. */
type DrawnGroup = Point & { places: LocatedPlace[]; order: number }

/** Joins the places that would touch each other at this zoom. The groups do not touch either. */
export function groupPlaces(places: LocatedPlace[], zoom: number): PlaceGroup[] {
  const reach = PIN_SIZE / (WORLD_SIZE * 2 ** zoom)
  // The world in squares not smaller than a place: each one can only touch those of its square and the ones around.
  const columns = Math.floor(1 / reach)
  const keyOf = ({ x, y }: Point, right = 0, down = 0) => {
    const column = Math.floor((x - Math.floor(x)) * columns) + right
    // The first column is next to the last one.
    return (Math.floor(y * columns) + down) * columns + ((column + columns) % columns)
  }
  const squares = new Map<number, Set<DrawnGroup>>()
  const groups = new Set<DrawnGroup>()

  /** Finds the oldest group that touches this one. */
  const findTouching = (group: DrawnGroup): DrawnGroup | undefined => {
    let oldest: DrawnGroup | undefined
    for (const down of [-1, 0, 1]) {
      for (const right of [-1, 0, 1]) {
        for (const other of squares.get(keyOf(group, right, down)) ?? []) {
          const isTouching = Math.hypot(eastwards(group.x, other.x), group.y - other.y) < reach
          if (isTouching && (!oldest || other.order < oldest.order)) oldest = other
        }
      }
    }
    return oldest
  }

  for (const [order, place] of places.entries()) {
    let group: DrawnGroup = { ...project(place.location), places: [place], order }
    for (;;) {
      const { x, y } = group
      const other = findTouching(group)
      if (!other) break
      // The joined group moves, so it can touch another one.
      groups.delete(other)
      squares.get(keyOf(other))?.delete(other)
      const weight = other.places.length / (other.places.length + group.places.length)
      group = {
        x: x + eastwards(x, other.x) * weight,
        y: y + (other.y - y) * weight,
        places: [...other.places, ...group.places],
        order,
      }
    }
    groups.add(group)
    const key = keyOf(group)
    squares.set(key, (squares.get(key) ?? new Set()).add(group))
  }
  return [...groups].map(({ x, y, places: joined }) => ({
    places: joined,
    center: joined.length === 1 ? joined[0].location : unproject({ x, y }),
  }))
}

/** Says whether a point is at less than this number of screens from the centre of a view, in each direction. */
export function isNear(point: Coordinates, { center, zoom }: MapView, { width, height }: Size, screens: number): boolean {
  const scale = WORLD_SIZE * 2 ** zoom
  const from = project(center)
  const to = project(point)
  return Math.abs(eastwards(from.x, to.x)) * scale < width * screens && Math.abs(to.y - from.y) * scale < height * screens
}

/** Returns the closest view with all these points, without going over `maxZoom`. */
export function fitView(points: Coordinates[], { width, height }: Size, maxZoom: number, margin = MARGIN): MapView {
  if (points.length === 0) return EMPTY_VIEW
  const projected = points.map(project)
  const ys = projected.map(({ y }) => y)
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)

  // The widest empty stretch stays out: it can be the one that crosses the 180 meridian.
  const xs = projected.map(({ x }) => x).sort((a, b) => a - b)
  const gaps = xs.map((x, i) => (i === 0 ? x + 1 - xs[xs.length - 1] : x - xs[i - 1]))
  const widest = Math.max(...gaps)
  const left = xs[gaps.indexOf(widest)]
  const span = 1 - widest

  const zoomFor = (pixels: number, part: number) => Math.log2(Math.max(1, pixels - 2 * margin) / (part * WORLD_SIZE))
  return {
    center: unproject({ x: left + span / 2, y: (top + bottom) / 2 }),
    zoom: Math.max(0, Math.min(maxZoom, zoomFor(width, span), zoomFor(height, bottom - top))),
  }
}

/** Returns the places that are nearest to the user, each one only in its nearest location. */
function nearestPlaces(places: LocatedPlace[], position: Coordinates): LocatedPlace[] {
  const sorted = sortByDistance(places, position).map(({ place }) => place)
  return withoutRepeated(sorted, ({ id }) => id).slice(0, NEAREST_COUNT)
}

/** Returns what the map shows when it opens: the user and their nearest places, or all of them without a position. */
export function initialView(places: LocatedPlace[], position: Coordinates | undefined, size: Size): MapView {
  const shown = position ? nearestPlaces(places, position) : places
  const points = shown.map(({ location }) => location)
  return fitView(position ? [position, ...points] : points, size, SINGLE_PLACE_ZOOM)
}

/** Returns the view where a group comes apart, or nothing when its places are too close even at the maximum zoom. */
export function viewToSeparate(places: LocatedPlace[], size: Size): MapView | undefined {
  const comesApart = (zoom: number) => groupPlaces(places, zoom).length > 1
  if (!comesApart(MAX_ZOOM)) return undefined
  const fitted = fitView(places.map(({ location }) => location), size, MAX_ZOOM)
  let zoom = groupingZoom(fitted.zoom)
  while (!comesApart(zoom)) zoom += 0.5
  return { center: fitted.center, zoom }
}
