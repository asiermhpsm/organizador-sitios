import { lazy, Suspense, useEffect, useState } from 'react'
import { formatCoordinates } from '../domain/coordinates'
import type { Coordinates } from '../domain/place'
import { MapBoundary } from './MapBoundary'

const PointsMap = lazy(() => import('./PointsMap'))

/** Small map with some points, to check that they are the right ones. Without connection there is none. */
export function LocationMap({ points }: { points: Coordinates[] }) {
  const [available, setAvailable] = useState(navigator.onLine)

  useEffect(() => {
    const show = () => { setAvailable(true) }
    addEventListener('online', show)
    return () => { removeEventListener('online', show) }
  }, [])

  if (!available) return null
  return (
    <MapBoundary fallback={null}>
      <div className="location-map" role="group" aria-label="Mapa de la ubicación">
        <Suspense>
          <PointsMap
            key={points.map(formatCoordinates).join(' ')}
            points={points}
            onFail={() => { setAvailable(false) }}
          />
        </Suspense>
      </div>
    </MapBoundary>
  )
}
