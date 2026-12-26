import type { ReactNode } from 'react'
import type { Category } from '../domain/category'
import { formatDistance, sortByDistance } from '../domain/distance'
import type { FoundPlace } from '../domain/geocoding'
import { REPEATED_LOCATION, WRONG_COORDINATES } from '../domain/locationForm'
import { cleanLocation, isSamePoint, readLocationText, type LocationText } from '../domain/locationText'
import { placePageUrl } from '../domain/maps'
import type { Coordinates, Place, PlaceLocation } from '../domain/place'
import type { PlusCode } from '../domain/plusCode'
import { describeProblem, nameReading } from '../domain/plusCodeReading'
import { findByName } from '../domain/search'
import { findPlaces, type SearchResult } from '../platform/geocoder'
import { locate } from '../platform/location'
import { readPlusCode } from '../platform/plusCodes'
import { Action, ActionLink } from './Actions'
import { FoundPlaces } from './FoundPlaces'
import { ICONS } from './Icon'
import { LocationBox } from './LocationBox'
import type { LocationNote } from './PlaceLocations'
import { PlaceRows } from './PlaceRows'
import { useRequest } from './useRequest'

/** Smallest margin shown, because no phone is more precise. */
const MIN_MARGIN_METRES = 10

const PROBLEMS = {
  denied: 'Rincones no tiene permiso para ver tu ubicación. Revísalo en Ajustes > Privacidad y seguridad > Localización.',
  unavailable: 'No se ha podido encontrar tu ubicación. Inténtalo de nuevo o pega su Plus Code.',
}

/** What is written in the search of a location, and what was found with it. */
export interface LocationSearch {
  text: string
  result?: SearchResult
  /** Whether the user has gone to Google Maps to look for it, and probably comes back with something copied. */
  isOutside?: boolean
}

/** A location, with what is known of it. */
export interface ChosenLocation {
  location: PlaceLocation
  note: LocationNote
  /** The result of the search by name, if it comes from there. */
  found?: FoundPlace
}

interface LocationScreenProps {
  title: string
  backLabel: string
  onBack: () => void
  search: LocationSearch
  onSearchChange: (search: LocationSearch) => void
  /** Name of the place, to look for it in Google Maps while nothing is written. */
  name: string
  /** Where the user is, if known. */
  position?: Coordinates
  /** The other locations of the place, which cannot be repeated. */
  others?: PlaceLocation[]
  onChoose: (chosen: ChosenLocation) => void
  /** The user goes to look for this name in Google Maps. */
  onLeave: (name: string) => void
  /** What is only for something that has no name yet. */
  start?: {
    noun: 'el sitio' | 'la tienda'
    /** Places among which it can already be, and how to open one. */
    saved?: { places: Place[]; categories: Category[]; onOpen: (place: Place) => void }
    /** Continues without a location. */
    onSkip: (name: string) => void
  }
  /** What can be done with the current location. */
  children?: ReactNode
}

/**
 * Looks for where a place is, with only one box for its name, its Plus Code or its coordinates. It only searches on the
 * Internet when the user asks.
 */
export function LocationScreen(props: LocationScreenProps) {
  const { title, backLabel, onBack, search, onSearchChange, name, position, others = [], onChoose, onLeave, start, children } = props
  const { text, result, isOutside } = search
  const { busy, message, setMessage, begin } = useRequest<'searching' | 'locating'>()
  const written = readLocationText(text)
  const searched = written.kind === 'name' ? written.name : ''
  const places = result && 'places' in result ? result.places : []
  const saved = start?.saved
  const known = saved && result ? sortByDistance(findByName(saved.places, searched), position) : []

  const write = (value: string) => {
    begin()
    onSearchChange({ text: value })
  }

  const choose = (location: PlaceLocation, note: Omit<LocationNote, 'point'>, found?: FoundPlace) => {
    const point = cleanLocation(location)
    if (others.some((other) => isSamePoint(other, point))) setMessage(REPEATED_LOCATION)
    else onChoose({ location: point, note: { ...note, point }, found })
  }

  const read = async (code: PlusCode) => {
    const isLast = begin('searching', 'Leyendo el Plus Code...')
    const reading = await readPlusCode(code, position, true)
    if (!isLast()) return
    if ('problem' in reading) setMessage(describeProblem(reading))
    else choose(reading.location, { title: nameReading(reading), reading })
  }

  const find = async () => {
    const isLast = begin('searching', 'Buscando...')
    onSearchChange({ text })
    const answer = await findPlaces(text, position)
    if (isLast()) onSearchChange({ text, result: answer })
  }

  /** Does what corresponds to a text. */
  const act = (content: LocationText) => {
    if (content.kind === 'code') void read(content.code)
    else if (content.kind === 'coordinates') choose(content.location, {})
    else if (content.kind === 'wrong') setMessage(WRONG_COORDINATES)
    else void find()
  }

  const locateUser = async () => {
    const isLast = begin('locating')
    const answer = await locate()
    if (!isLast()) return
    if ('problem' in answer) {
      setMessage(PROBLEMS[answer.problem])
      return
    }
    const margin = formatDistance(Math.max(answer.margin, MIN_MARGIN_METRES))
    choose(answer.position, { title: 'Tu ubicación actual', detail: `Con un margen de unos ${margin}` })
  }

  const describe = () => {
    if (message || !result) return message
    const orElse = start ? `guarda ${start.noun} sin ubicación` : 'añade la ubicación más tarde'
    if ('problem' in result) {
      return result.problem === 'offline'
        ? `Para buscar por el nombre hace falta conexión. Pega su Plus Code o ${orElse}.`
        : `El buscador no responde. Inténtalo más tarde, pega su Plus Code o ${orElse}.`
    }
    return places.length > 0 ? '' : 'No hay resultados. Prueba con menos palabras o añade la ciudad.'
  }

  const here = (
    <Action
      icon={ICONS.locate}
      title={busy === 'locating' ? 'Buscando tu ubicación...' : 'Estoy aquí ahora'}
      detail="Usa tu ubicación actual"
      disabled={busy === 'locating'}
      onPress={() => { void locateUser() }}
    />
  )
  const outside = (
    <ActionLink
      icon={ICONS.map}
      title={result && searched ? `Buscar «${searched}» en Google Maps` : 'Buscar en Google Maps'}
      detail="Copia allí su Plus Code y pégalo arriba"
      href={placePageUrl(searched || name.trim())}
      onPress={() => {
        onSearchChange({ ...search, isOutside: true })
        onLeave(searched)
      }}
    />
  )
  const skip = start && (
    <Action
      icon={ICONS.add}
      title={result && searched
        ? `Guardar «${searched}» sin ubicación`
        : start.noun === 'el sitio' ? 'Escribirlo a mano' : 'Escribirla a mano'}
      detail={result && searched ? undefined : 'Solo hace falta el nombre'}
      onPress={() => { start.onSkip(searched) }}
    />
  )

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={onBack}>{backLabel}</button>
        <h1>{title}</h1>
        <span />
      </header>
      <main className="stack">
        <LocationBox
          label="Nombre o Plus Code"
          text={text}
          hint={describe()}
          onHint={setMessage}
          onWrite={write}
          onSearch={act}
          searching={busy === 'searching'}
          isOutside={isOutside}
          townAdvice="Escribe detrás su ciudad. Si está cerca de ti, pulsa Buscar."
        />
        {saved && known.length > 0 && (
          <section className="place-list search-results">
            <h2>Ya lo tienes guardado</h2>
            <PlaceRows
              places={known}
              categories={saved.categories}
              onOpen={({ id: opened }) => {
                const place = saved.places.find((other) => other.id === opened)
                if (place) saved.onOpen(place)
              }}
            />
          </section>
        )}
        <FoundPlaces
          places={places}
          position={position}
          onChoose={(place) => { choose({ ...place.location, label: place.address }, { title: place.name }, place) }}
        />
        {result
          ? (
            <section className="actions">
              <h2>¿No está?</h2>
              {!start && here}
              {outside}
              {skip}
            </section>
          )
          : (
            <div className="actions">
              {here}
              {outside}
              {skip}
            </div>
          )}
        {children}
      </main>
    </>
  )
}
