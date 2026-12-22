import { findCategory } from '../domain/category'
import { PRICE_LABELS } from '../domain/describe'
import { formatDistance, sortByDistance } from '../domain/distance'
import { pickRandom } from '../domain/random'
import { searchPlaces } from '../domain/search'
import type { UserLocation } from '../platform/location'
import { CategoryIcon, Icon, ICONS } from './Icon'
import type { Library } from './useLibrary'

const LOCATION_PROBLEMS = {
  denied: 'Sin permiso de ubicación, la lista va por nombre. Revísalo en Ajustes > Privacidad y seguridad > Localización.',
  unavailable: 'No se encuentra tu ubicación. La lista va por nombre.',
}

interface PlacesScreenProps {
  library: Library
  location: UserLocation
  query: string
  onQueryChange: (query: string) => void
  onOpen: (id: string) => void
  onOpenMap: () => void
}

/** List of saved places, the nearest first. */
export function PlacesScreen(props: PlacesScreenProps) {
  const { library: { places, categories }, location, query, onQueryChange, onOpen, onOpenMap } = props
  const { position, problem, retry } = location
  const found = sortByDistance(searchPlaces(places, categories, query), position)

  const surprise = () => {
    const chosen = pickRandom(found)
    if (chosen) onOpen(chosen.place.id)
  }

  return (
    <main className="list-screen">
      <div className="list-header">
        <h1>{position ? 'Cerca de ti' : 'Sitios'}</h1>
        <button type="button" aria-label="Sorpréndeme" disabled={found.length === 0} onClick={surprise}>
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
          {!position && (
            <div className="location-notice">
              <p>{problem ? LOCATION_PROBLEMS[problem] : 'Buscando tu ubicación...'}</p>
              {problem && <button type="button" onClick={retry}>Reintentar</button>}
            </div>
          )}
          {found.length === 0 && <p className="empty">Ningún sitio coincide con la búsqueda.</p>}
        </>
      )}
      <ul className="place-list">
        {found.map(({ place: { id, name, categoryId, price, rating, visited }, distance }) => {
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
    </main>
  )
}
