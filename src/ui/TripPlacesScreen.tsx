import { useState } from 'react'
import { setTripPlaces } from '../data/trips'
import { findCategory, type Category } from '../domain/category'
import type { Place } from '../domain/place'
import { searchPlaces } from '../domain/search'
import type { Trip } from '../domain/trip'
import { placesOfTrip, sortByCities } from '../domain/tripPlaces'
import { useUnsaved } from '../platform/backGesture'
import { Icon, ICONS } from './Icon'
import { SearchBox } from './SearchBox'
import { useAction } from './useAction'

interface TripPlacesScreenProps {
  trip: Trip
  places: Place[]
  categories: Category[]
  onClose: () => void
}

/** Chooses which places were visited in a trip. Nothing changes until it is saved. */
export function TripPlacesScreen({ trip, places, categories, onClose }: TripPlacesScreenProps) {
  const [before] = useState(() => placesOfTrip(trip, places).map(({ id }) => id))
  const [chosen, setChosen] = useState(before)
  const [query, setQuery] = useState('')
  const { run, working, failure } = useAction()
  useUnsaved(chosen.length !== before.length || chosen.some((id) => !before.includes(id)))
  const found = sortByCities(searchPlaces(places, categories, query), trip.cities)

  const toggle = (id: string) => {
    setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id])
  }
  const save = () => {
    void run(async () => {
      await setTripPlaces(trip.id, chosen)
      onClose()
    }, 'No se ha podido guardar. Inténtalo de nuevo.')
  }

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={onClose}>Cancelar</button>
        <h1>Sitios del viaje</h1>
        <button type="button" disabled={working} onClick={save}>Guardar</button>
      </header>
      <main className="stack destinations">
        <SearchBox label="Buscar en tus sitios" value={query} onChange={setQuery} />
        {failure && <p role="alert" className="error">{failure}</p>}
        <p className="hint">
          {places.length === 0
            ? 'Todavía no hay sitios guardados.'
            : found.length === 0 ? 'Ningún sitio coincide con la búsqueda.' : 'Los que añadas se marcarán como visitados.'}
        </p>
        <div className="place-list search-results">
          <ul>
            {found.map(({ place, nearness }) => (
              <li key={place.id}>
                <button
                  type="button"
                  className="mark"
                  aria-pressed={chosen.includes(place.id)}
                  onClick={() => { toggle(place.id) }}
                >
                  <span>{chosen.includes(place.id) && <Icon path={ICONS.check} />}</span>
                  <span className="row">
                    <span className="row-text">
                      <strong>{place.name}</strong>
                      <span>{[findCategory(categories, place.categoryId).name, nearness].filter(Boolean).join(' · ')}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </>
  )
}
