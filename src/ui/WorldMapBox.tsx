import { lazy, Suspense } from 'react'
import { MapBoundary } from './MapBoundary'
import type { WorldMapProps } from './WorldMap'

// The map library and the outlines are large: they are only loaded when a map opens.
const WorldMap = lazy(() => import('./WorldMap'))

/** The map of the countries, which never prevents the rest of the screen from working. */
export function WorldMapBox(props: WorldMapProps) {
  return (
    <MapBoundary>
      <Suspense fallback={<p className="map-notice">Abriendo el mapa...</p>}>
        <WorldMap {...props} />
      </Suspense>
    </MapBoundary>
  )
}
