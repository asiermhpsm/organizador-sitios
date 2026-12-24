import type { MapView } from '../domain/map'
import { visitedCountries } from '../domain/travelStats'
import type { Mark, Trip } from '../domain/trip'
import { Icon, ICONS } from './Icon'
import { WorldMapBox } from './WorldMapBox'

interface WorldMapScreenProps {
  trips: Trip[]
  marks: Mark[]
  /** Where the user left the map. */
  view?: MapView
  onOpen: (code: string, view: MapView) => void
  onClose: () => void
}

/** The map of the visited countries in full screen. */
export function WorldMapScreen({ trips, marks, view, onOpen, onClose }: WorldMapScreenProps) {
  return (
    <main className="map-screen">
      <div className="list-header">
        <h1>Mapa de viajes</h1>
        <button type="button" aria-label="Cerrar" onClick={onClose}>
          <Icon path={ICONS.remove} />
        </button>
      </div>
      <p className="map-notice">Toca un país para abrir su ficha.</p>
      <div className="map-area">
        <WorldMapBox visited={[...visitedCountries(trips, marks)]} view={view} onOpen={onOpen} />
      </div>
    </main>
  )
}
