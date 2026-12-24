import { useId, useRef, useState, type SyntheticEvent } from 'react'
import { findCountry } from '../domain/countries'
import { distanceBetween, formatDistance } from '../domain/distance'
import type { FoundPlace } from '../domain/geocoding'
import type { Coordinates } from '../domain/place'
import { findPlaces, type SearchResult } from '../platform/geocoder'

interface PlaceSearchScreenProps {
  /** Text to start with. */
  initialText: string
  /** What it is for. The last two only look for towns, and the others can be saved without a location. */
  saving: 'el sitio' | 'la idea' | 'el viaje' | 'tu ciudad'
  /** Where the user is, if known. */
  position?: Coordinates
  onChoose: (place: FoundPlace) => void
  onCancel: () => void
}

/** Looks for the location of a place by its name. It only searches when the user asks. */
export function PlaceSearchScreen(props: PlaceSearchScreenProps) {
  const { initialText, saving, position, onChoose, onCancel } = props
  const [text, setText] = useState(initialText)
  const [result, setResult] = useState<SearchResult>()
  const [searching, setSearching] = useState(false)
  const latest = useRef(0)
  const box = useRef<HTMLInputElement>(null)
  const id = useId()
  const onlyTowns = saving === 'el viaje' || saving === 'tu ciudad'
  // Trips need to know the country of their towns.
  const places = (result && 'places' in result ? result.places : [])
    .filter(({ country }) => !onlyTowns || findCountry(country ?? ''))

  const write = (value: string) => {
    // An answer to the previous text is no longer of interest.
    latest.current += 1
    setSearching(false)
    setText(value)
  }

  const search = async (event: SyntheticEvent) => {
    event.preventDefault()
    // Hides the keyboard, which would cover the results.
    box.current?.blur()
    latest.current += 1
    const request = latest.current
    setSearching(true)
    setResult(undefined)
    const answer = await findPlaces(text, position, onlyTowns)
    if (request !== latest.current) return
    setSearching(false)
    setResult(answer)
  }

  const describe = () => {
    if (searching) return 'Buscando...'
    if (!result) return ''
    if (saving === 'tu ciudad' && 'problem' in result) {
      return `${result.problem === 'offline' ? 'Para buscar hace falta conexión' : 'El buscador no responde'}. `
        + 'Inténtalo más tarde o elige una ciudad cercana de la lista.'
    }
    if (onlyTowns && 'problem' in result) {
      return result.problem === 'offline'
        ? 'Para buscar hace falta conexión. Puedes añadir solo el país y completar el viaje más tarde.'
        : 'El buscador no responde. Inténtalo más tarde o añade solo el país.'
    }
    if ('problem' in result) {
      return result.problem === 'offline'
        ? `Para buscar hace falta conexión. Puedes guardar ${saving} sin ubicación y añadirla más tarde.`
        : 'El buscador no responde. Inténtalo más tarde o pega las coordenadas.'
    }
    if (places.length > 0) return ''
    return onlyTowns
      ? 'No hay resultados. Revisa cómo está escrito.'
      : 'No hay resultados. Prueba con menos palabras o añade la ciudad.'
  }

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={onCancel}>Cancelar</button>
        <h1>{onlyTowns ? 'Buscar un pueblo' : 'Buscar por nombre'}</h1>
        <span />
      </header>
      <main className="stack">
        <form className="field" onSubmit={(event) => { void search(event) }}>
          <label htmlFor={id}>{onlyTowns ? 'Nombre del pueblo' : 'Nombre o dirección'}</label>
          <div className="tag-entry">
            <input
              ref={box}
              id={id}
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              value={text}
              onChange={(event) => { write(event.target.value) }}
            />
            <button type="submit" className="secondary" disabled={!text.trim() || searching}>Buscar</button>
          </div>
          <p className="hint" aria-live="polite">{describe()}</p>
        </form>
        {places.length > 0 && (
          <div className="place-list search-results">
            <ul>
              {places.map((place, i) => (
                <li key={i}>
                  <button type="button" onClick={() => { onChoose(place) }}>
                    <span className="row">
                      <span className="row-text">
                        <strong>{place.name}</strong>
                        <span>{place.address}</span>
                      </span>
                      {position && (
                        <span className="row-side">{formatDistance(distanceBetween(position, place.location))}</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="hint">
          Resultados de{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>
        </p>
      </main>
    </>
  )
}
