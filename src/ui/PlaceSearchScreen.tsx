import { useId, useRef, useState, type SyntheticEvent } from 'react'
import { findCountry } from '../domain/countries'
import { distanceBetween, formatDistance } from '../domain/distance'
import type { FoundPlace } from '../domain/geocoding'
import type { Coordinates } from '../domain/place'
import { parsePlusCode, type PlusCode } from '../domain/plusCode'
import { describeProblem, type PlusCodeReading } from '../domain/plusCodeReading'
import { findPlaces, type SearchResult } from '../platform/geocoder'
import { countryAt, readPlusCode } from '../platform/plusCodes'
import { CodePlaceForm, type CodePlace } from './CodePlaceForm'

interface PlaceSearchScreenProps {
  /** Text to start with. */
  initialText: string
  /**
   * What it is for. A trip needs to know the country, and also admits a Plus Code. The last one only looks for towns.
   * The first two can be saved without a location.
   */
  saving: 'el sitio' | 'la idea' | 'el viaje' | 'tu ciudad'
  /** Where the user is, if known. */
  position?: Coordinates
  /** Where the trip was, or the user is, if known: it chooses between towns of the same name in a Plus Code. */
  near?: Coordinates
  onChoose: (place: FoundPlace) => void
  onCancel: () => void
}

/** Looks for the location of a place by its name. It only searches when the user asks. */
export function PlaceSearchScreen(props: PlaceSearchScreenProps) {
  const { initialText, saving, position, near, onChoose, onCancel } = props
  const [text, setText] = useState(initialText)
  const [result, setResult] = useState<SearchResult>()
  const [codePlace, setCodePlace] = useState<CodePlace>()
  const [codeMessage, setCodeMessage] = useState('')
  const [searching, setSearching] = useState(false)
  const latest = useRef(0)
  const box = useRef<HTMLInputElement>(null)
  const id = useId()
  const isTrip = saving === 'el viaje'
  const onlyTowns = saving === 'tu ciudad'
  const places = (result && 'places' in result ? result.places : [])
    .filter(({ country }) => !(isTrip || onlyTowns) || findCountry(country ?? ''))

  const write = (value: string) => {
    // An answer to the previous text is no longer of interest.
    latest.current += 1
    setSearching(false)
    setCodePlace(undefined)
    setCodeMessage('')
    setText(value)
  }

  const showCode = async (reading: PlusCodeReading) => {
    latest.current += 1
    const request = latest.current
    const country = reading.country ?? await countryAt(reading.location)
    if (request === latest.current) setCodePlace({ reading, country })
  }

  const readCode = async (code: PlusCode, request: number) => {
    const answer = await readPlusCode(code, near, false)
    if (request !== latest.current) return
    if ('problem' in answer) setCodeMessage(describeProblem(answer))
    else await showCode(answer)
    setSearching(false)
  }

  const search = async (event: SyntheticEvent) => {
    event.preventDefault()
    // Hides the keyboard, which would cover the results.
    box.current?.blur()
    latest.current += 1
    const request = latest.current
    setSearching(true)
    setResult(undefined)
    setCodePlace(undefined)
    setCodeMessage('')
    const code = isTrip ? parsePlusCode(text) : undefined
    if (code) {
      await readCode(code, request)
      return
    }
    const answer = await findPlaces(text, position, onlyTowns)
    if (request !== latest.current) return
    setSearching(false)
    setResult(answer)
  }

  const describe = () => {
    if (searching) return 'Buscando...'
    if (codeMessage) return codeMessage
    if (codePlace) return ''
    if (!result) return isTrip ? 'También puedes pegar el Plus Code que enseña Google Maps.' : ''
    if (saving === 'tu ciudad' && 'problem' in result) {
      return `${result.problem === 'offline' ? 'Para buscar hace falta conexión' : 'El buscador no responde'}. `
        + 'Inténtalo más tarde o elige una ciudad cercana de la lista.'
    }
    if (isTrip && 'problem' in result) {
      return result.problem === 'offline'
        ? 'Para buscar hace falta conexión. Puedes pegar un Plus Code, o añadir solo el país y completar el viaje más tarde.'
        : 'El buscador no responde. Inténtalo más tarde, pega un Plus Code o añade solo el país.'
    }
    if ('problem' in result) {
      return result.problem === 'offline'
        ? `Para buscar hace falta conexión. Puedes guardar ${saving} sin ubicación y añadirla más tarde.`
        : 'El buscador no responde. Inténtalo más tarde o pega las coordenadas.'
    }
    if (places.length > 0) return ''
    if (isTrip) return 'No hay resultados. Revisa cómo está escrito o pega su Plus Code de Google Maps.'
    return onlyTowns
      ? 'No hay resultados. Revisa cómo está escrito.'
      : 'No hay resultados. Prueba con menos palabras o añade la ciudad.'
  }

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={onCancel}>Cancelar</button>
        <h1>{isTrip ? 'Buscar un lugar' : onlyTowns ? 'Buscar un pueblo' : 'Buscar por nombre'}</h1>
        <span />
      </header>
      <main className="stack">
        <form className="field" onSubmit={(event) => { void search(event) }}>
          <label htmlFor={id}>{isTrip ? 'Nombre o Plus Code' : onlyTowns ? 'Nombre del pueblo' : 'Nombre o dirección'}</label>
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
        {codePlace && (
          <CodePlaceForm
            place={codePlace}
            near={near}
            onChange={(reading) => { void showCode(reading) }}
            onAdd={onChoose}
          />
        )}
        {places.length > 0 && (
          <div className="place-list search-results">
            <ul>
              {places.map((place, i) => (
                <li key={i}>
                  <button type="button" onClick={() => { onChoose(place) }}>
                    <span className="row">
                      <span className="row-text">
                        <strong>{place.name}</strong>
                        <span>
                          {isTrip
                            ? [place.isTown ? 'Ciudad o pueblo' : 'Otro lugar', place.address].filter(Boolean).join(' · ')
                            : place.address}
                        </span>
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
