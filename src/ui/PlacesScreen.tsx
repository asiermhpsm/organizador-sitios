import type { ReactNode } from 'react'
import type { Category } from '../domain/category'
import { sortByDistance } from '../domain/distance'
import { countFilters, type Filters } from '../domain/filters'
import { pickRandom } from '../domain/random'
import type { Found, Spot } from '../domain/spot'
import type { Zone } from '../domain/zone'
import type { UserLocation } from '../platform/location'
import { Icon, ICONS } from './Icon'
import { PlaceRows } from './PlaceRows'
import { useScrollMemory } from './useScrollMemory'
import { ZoneNotice } from './ZoneNotice'

const LOCATION_PROBLEMS = {
  denied: 'Sin permiso de ubicación, la lista va por nombre. Revísalo en Ajustes > Privacidad y seguridad > Localización.',
  unavailable: 'No se encuentra tu ubicación. La lista va por nombre.',
}

interface PlacesScreenProps {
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
  onChooseZone: () => void
  onLeaveZone: () => void
  query: string
  onQueryChange: (query: string) => void
  filters: Filters
  onFiltersChange: (filters: Filters) => void
  onOpenFilters: () => void
  onOpen: (spot: Spot) => void
  onOpenMap: () => void
}

/** List of saved places, with the ideas that have a shop, the nearest first. */
export function PlacesScreen(props: PlacesScreenProps) {
  const { notice, categories, found, empty, location, zone, onChooseZone, onLeaveZone, onOpen, onOpenMap } = props
  const { query, onQueryChange, filters, onFiltersChange, onOpenFilters } = props
  const { problem, retry } = location
  const position = zone?.location ?? location.position
  const matching = sortByDistance<Spot>([...found.matching, ...found.ideas], position)
  const unknown = sortByDistance(found.unknown, position)
  const chosenFilters = countFilters(filters)
  const onlyPending = filters.visited === false
  const list = useScrollMemory<HTMLDivElement>('places', JSON.stringify([query, filters, zone]))

  const surprise = () => {
    const chosen = pickRandom(sortByDistance(found.matching, position))
    if (chosen) onOpen(chosen.place)
  }

  return (
    <main className="list-screen">
      <div className="list-header">
        <div className="list-title">
          <h1 className={zone && 'zone'}>{zone ? `Cerca de ${zone.name}` : position ? 'Cerca de ti' : 'Sitios'}</h1>
          {!empty && (
            <button type="button" aria-label="Elegir otra zona" onClick={onChooseZone}>
              <Icon path={ICONS.expand} />
            </button>
          )}
        </div>
        <button type="button" aria-label="Sorpréndeme" disabled={found.matching.length === 0} onClick={surprise}>
          <Icon path={ICONS.surprise} />
        </button>
        <button type="button" className="map-button" onClick={onOpenMap}>
          <Icon path={ICONS.map} />
          Mapa
        </button>
      </div>
      {notice}
      {zone && <ZoneNotice zone={zone} onLeave={onLeaveZone} />}
      {empty ? (
        <p className="empty">Todavía no hay sitios. Pulsa el botón + para añadir el primero.</p>
      ) : (
        <>
          <div className="search">
            <Icon path={ICONS.search} />
            <input
              type="search"
              aria-label="Buscar en tus sitios"
              placeholder="Buscar en tus sitios"
              autoComplete="off"
              enterKeyHint="search"
              value={query}
              onChange={(event) => { onQueryChange(event.target.value) }}
              // Hides the keyboard, because the list is already filtered.
              onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
            />
          </div>
          <div className="quick-filters chips">
            <button type="button" aria-pressed={filters.categories.length > 0} onClick={onOpenFilters}>
              Categoría
            </button>
            <button
              type="button"
              aria-pressed={onlyPending}
              onClick={() => { onFiltersChange({ ...filters, visited: onlyPending ? undefined : false }) }}
            >
              Pendientes
            </button>
            <button type="button" aria-pressed={filters.prices.length > 0} onClick={onOpenFilters}>
              Precio
            </button>
            <button type="button" className="all-filters" onClick={onOpenFilters}>
              <Icon path={ICONS.filters} />
              {chosenFilters > 0 ? `Filtros (${String(chosenFilters)})` : 'Filtros'}
            </button>
          </div>
          {!position && (
            <div className="location-notice">
              <p>{problem ? LOCATION_PROBLEMS[problem] : 'Buscando tu ubicación...'}</p>
              {problem && <button type="button" onClick={retry}>Reintentar</button>}
            </div>
          )}
          {matching.length + unknown.length === 0 && (
            <p className="empty">
              {chosenFilters > 0
                ? 'Ningún sitio coincide. Prueba a quitar algún filtro.'
                : 'Ningún sitio coincide con la búsqueda.'}
            </p>
          )}
        </>
      )}
      <div className="place-list" ref={list}>
        <PlaceRows places={matching} categories={categories} onOpen={onOpen} />
        {unknown.length > 0 && (
          <>
            <h2>{chosenFilters > 1 ? 'Sin dato para estos filtros' : 'Sin dato para este filtro'}</h2>
            <PlaceRows places={unknown} categories={categories} onOpen={onOpen} />
          </>
        )}
      </div>
    </main>
  )
}
