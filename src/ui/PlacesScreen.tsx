import { findCategory, type Category } from '../domain/category'
import { PRICE_LABELS } from '../domain/describe'
import { formatDistance, sortByDistance, type NearbyPlace } from '../domain/distance'
import { countFilters, type FilteredPlaces, type Filters } from '../domain/filters'
import type { Library } from '../domain/library'
import { pickRandom } from '../domain/random'
import type { UserLocation } from '../platform/location'
import { CategoryIcon, Icon, ICONS } from './Icon'

const LOCATION_PROBLEMS = {
  denied: 'Sin permiso de ubicación, la lista va por nombre. Revísalo en Ajustes > Privacidad y seguridad > Localización.',
  unavailable: 'No se encuentra tu ubicación. La lista va por nombre.',
}

interface PlaceRowsProps {
  places: NearbyPlace[]
  categories: Category[]
  onOpen: (id: string) => void
}

function PlaceRows({ places, categories, onOpen }: PlaceRowsProps) {
  return (
    <ul>
      {places.map(({ place: { id, name, categoryId, price, rating, visited }, distance }) => {
        const category = findCategory(categories, categoryId)
        const summary = [category.name, price && PRICE_LABELS[price], rating && `★ ${String(rating)}`]
        return (
          <li key={id}>
            <button type="button" onClick={() => { onOpen(id) }}>
              <CategoryIcon name={category.icon} />
              <span className="row">
                <span className="row-text">
                  <strong>{name}</strong>
                  <span>{summary.filter(Boolean).join(' · ')}</span>
                </span>
                <span className="row-side">
                  {distance !== undefined && <span>{formatDistance(distance)}</span>}
                  <span className={visited ? 'state' : 'state pending'}>
                    {visited ? 'Visitado' : 'Pendiente'}
                  </span>
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

interface PlacesScreenProps {
  library: Library
  /** Places that meet the search and the filters. */
  found: FilteredPlaces
  location: UserLocation
  query: string
  onQueryChange: (query: string) => void
  filters: Filters
  onFiltersChange: (filters: Filters) => void
  onOpenFilters: () => void
  onOpen: (id: string) => void
  onOpenMap: () => void
}

/** List of saved places, the nearest first. */
export function PlacesScreen(props: PlacesScreenProps) {
  const { library: { places, categories }, found, location, onOpen, onOpenMap } = props
  const { query, onQueryChange, filters, onFiltersChange, onOpenFilters } = props
  const { position, problem, retry } = location
  const matching = sortByDistance(found.matching, position)
  const unknown = sortByDistance(found.unknown, position)
  const chosenFilters = countFilters(filters)
  const onlyPending = filters.visited === false

  const surprise = () => {
    const chosen = pickRandom(matching)
    if (chosen) onOpen(chosen.place.id)
  }

  return (
    <main className="list-screen">
      <div className="list-header">
        <h1>{position ? 'Cerca de ti' : 'Sitios'}</h1>
        <button type="button" aria-label="Sorpréndeme" disabled={matching.length === 0} onClick={surprise}>
          <Icon path={ICONS.surprise} />
        </button>
        <button type="button" className="map-button" onClick={onOpenMap}>
          <Icon path={ICONS.map} />
          Mapa
        </button>
      </div>
      {places.length === 0 ? (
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
      <div className="place-list">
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
