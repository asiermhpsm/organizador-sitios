import { fitView, type MapView, type Size } from './map'
import type { Coordinates } from './place'

type Position = [lng: number, lat: number]

/** Shape of each country, as `scripts/geography.py` writes it. One without an outline is a point. */
export interface Outlines {
  type: 'FeatureCollection'
  features: {
    type: 'Feature'
    properties: { code: string }
    geometry: { type: 'MultiPolygon'; coordinates: Position[][][] } | { type: 'Point'; coordinates: Position }
  }[]
}

/** A small country is seen with what surrounds it. */
const MAX_COUNTRY_ZOOM = 6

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
