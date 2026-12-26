import { lazy, Suspense, type ReactNode } from 'react'
import type { Category } from '../domain/category'
import { sortByDistance } from '../domain/distance'
import { countFilters, type Filters } from '../domain/filters'
import { describeMissing, pinId, placesOnMap, withoutRepeated, type MapView } from '../domain/map'
import type { Found, Spot } from '../domain/spot'
import type { Zone } from '../domain/zone'
import type { UserLocation } from '../platform/location'
import { Icon, ICONS } from './Icon'
import { MapBoundary } from './MapBoundary'
import { PlaceRows } from './PlaceRows'
import { ZoneNotice } from './ZoneNotice'

// The map library is large: it is only loaded when the map opens.
const MapCanvas = lazy(() => import('./MapCanvas'))

const LOCATION_PROBLEMS = {
  denied: 'Sin permiso de ubicación no sales en el mapa. Revísalo en Ajustes > Privacidad y seguridad > Localización.',
  unavailable: 'No se encuentra tu ubicación.',
}

/** What is remembered of the map while a place or the filters are open. */
export interface MapState {
  /** Where the user left it. Absent until they move it. */
  view?: MapView
  /** Pins whose card is open. */
  selected: string[]
}

interface MapScreenProps {
  /** What goes under the title, if there is anything to say. */
  notice?: ReactNode
  categories: Category[]
  /** Places and ideas that meet the search and the filters. */
  found: Found
  /** Whether there is nothing to show, not even without search or filters. */
  empty: boolean
  location: UserLocation
  /** Where the distances are measured from, instead of where the user is. */
  zone?: Zone
  onLeaveZone: () => void
  query: string
  filters: Filters
  state: MapState
  onStateChange: (change: Partial<MapState>) => void
  onOpenFilters: () => void
  onOpenList: () => void
  onOpen: (spot: Spot) => void
}

/** The places of the list on a map. */
export function MapScreen(props: MapScreenProps) {
  const { notice, categories, found, empty, location, zone, onLeaveZone, query, filters } = props
  const { state, onStateChange, onOpenFilters, onOpenList, onOpen } = props
  const { position, problem, retry } = location
  const centre = zone?.location ?? position
  const places = placesOnMap(found)
  const chosen = places.filter((place) => state.selected.includes(pinId(place)))
  // Several locations of a place can be too close to be told apart.
  const card = withoutRepeated(sortByDistance(chosen, centre), ({ place }) => place.id)
  const chosenFilters = countFilters(filters)
  const nothingFound = found.matching.length + found.unknown.length + found.ideas.length === 0
  const missing = describeMissing(found)

  return (
    <main className="map-screen">
      <div className="list-header">
        <h1>Mapa</h1>
        <button type="button" className="filters-button" onClick={onOpenFilters}>
          {chosenFilters > 0 ? `Filtros (${String(chosenFilters)})` : 'Filtros'}
        </button>
        <button type="button" className="map-button" onClick={onOpenList}>
          <Icon path={ICONS.list} />
          Lista
        </button>
      </div>
      {notice}
      {zone && <ZoneNotice zone={zone} onLeave={onLeaveZone} />}
      {problem && !zone && (
        <div className="location-notice">
          <p>{LOCATION_PROBLEMS[problem]}</p>
          <button type="button" onClick={retry}>Reintentar</button>
        </div>
      )}
      {empty && <p className="map-notice">Todavía no hay sitios. Pulsa el botón + para añadir el primero.</p>}
      {!empty && query.trim() && <p className="map-notice">Búsqueda: {query.trim()}</p>}
      {!empty && nothingFound && <p className="map-notice">Ningún sitio coincide.</p>}
      {missing && <p className="map-notice">{missing}</p>}
      <div className="map-area">
        <MapBoundary>
          <Suspense fallback={<p className="map-notice">Abriendo el mapa...</p>}>
            <MapCanvas
              places={places}
              categories={categories}
              position={position}
              centre={centre}
              view={state.view}
              onViewChange={(view) => { onStateChange({ view }) }}
              selected={state.selected}
              onSelect={(selected) => { onStateChange({ selected }) }}
            >
              {card.length > 0 && (
                <div className="map-card place-list">
                  <PlaceRows places={card} categories={categories} onOpen={onOpen} arrow />
                </div>
              )}
            </MapCanvas>
          </Suspense>
        </MapBoundary>
      </div>
    </main>
  )
}
