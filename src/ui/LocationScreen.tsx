import { useEffect, useRef, useState, type ClipboardEvent, type ReactNode, type SyntheticEvent } from 'react'
import type { Category } from '../domain/category'
import { distanceBetween, formatDistance, sortByDistance } from '../domain/distance'
import { describeKind } from '../domain/foundKind'
import type { FoundPlace } from '../domain/geocoding'
import { REPEATED_LOCATION, WRONG_COORDINATES } from '../domain/locationForm'
import { cleanLocation, isSamePoint, readLocationText } from '../domain/locationText'
import { placePageUrl } from '../domain/maps'
import type { Coordinates, Place, PlaceLocation } from '../domain/place'
import type { PlusCode } from '../domain/plusCode'
import { describeProblem, nameReading } from '../domain/plusCodeReading'
import { findByName } from '../domain/search'
import { readCopiedText } from '../platform/clipboard'
import { findPlaces, type SearchResult } from '../platform/geocoder'
import { locate } from '../platform/location'
import { readPlusCode } from '../platform/plusCodes'
import { CategoryIcon, Icon, ICONS } from './Icon'
import type { LocationNote } from './PlaceLocations'
import { PlaceRows } from './PlaceRows'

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
  others: PlaceLocation[]
  onChoose: (chosen: ChosenLocation) => void
  /** The user goes to look for this name in Google Maps. */
  onLeave: (name: string) => void
  /** What is only for the first step of a new place. */
  start?: {
    places: Place[]
    categories: Category[]
    onOpenSaved: (place: Place) => void
    /** Continues without a location. */
    onSkip: (name: string) => void
  }
  /** What can be done with the current location. */
  children?: ReactNode
}

interface ActionProps {
  icon: string
  title: string
  detail?: string
}

/** Contents of a row that does something. */
function ActionText({ icon, title, detail }: ActionProps) {
  return (
    <>
      <Icon path={icon} />
      <span className="row-text">
        <span>{title}</span>
        {' '}
        {detail && <span>{detail}</span>}
      </span>
    </>
  )
}

function Action({ onPress, disabled, ...text }: ActionProps & { onPress: () => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onPress}>
      <ActionText {...text} />
    </button>
  )
}

function ActionLink({ href, onPress, ...text }: ActionProps & { href: string; onPress: () => void }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" onClick={onPress}>
      <ActionText {...text} />
    </a>
  )
}

/**
 * Looks for where a place is, with only one box for its name, its Plus Code or its coordinates. It only searches on the
 * Internet when the user asks.
 */
export function LocationScreen(props: LocationScreenProps) {
  const { title, backLabel, onBack, search, onSearchChange, name, position, others, onChoose, onLeave, start, children } = props
  const { text, result, isOutside } = search
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState<'searching' | 'locating'>()
  const latest = useRef(0)
  const box = useRef<HTMLInputElement>(null)
  const written = readLocationText(text)
  const searched = written.kind === 'name' ? written.name : ''
  const places = result && 'places' in result ? result.places : []
  const saved = start && result ? sortByDistance(findByName(start.places, searched), position) : []

  // An answer that arrives when the screen is closed is no longer of interest.
  useEffect(() => () => { latest.current += 1 }, [])

  /** Starts something that takes a while. What the user does next wins over it. */
  const begin = (what?: typeof busy) => {
    latest.current += 1
    const request = latest.current
    setBusy(what)
    setMessage('')
    return () => {
      if (request !== latest.current) return false
      setBusy(undefined)
      return true
    }
  }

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
    const isLast = begin('searching')
    setMessage('Leyendo el Plus Code...')
    const reading = await readPlusCode(code, position, true)
    if (!isLast()) return
    setMessage('')
    if ('problem' in reading) setMessage(describeProblem(reading))
    else choose(reading.location, { title: nameReading(reading), reading })
  }

  const find = async () => {
    const isLast = begin('searching')
    setMessage('Buscando...')
    onSearchChange({ text })
    const answer = await findPlaces(text, position)
    if (!isLast()) return
    setMessage('')
    onSearchChange({ text, result: answer })
  }

  /** Does what corresponds to a text. */
  const act = (content: ReturnType<typeof readLocationText>) => {
    if (content.kind === 'code') void read(content.code)
    else if (content.kind === 'coordinates') choose(content.location, {})
    else if (content.kind === 'wrong') setMessage(WRONG_COORDINATES)
    else void find()
  }

  const submit = (event: SyntheticEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    // Hides the keyboard, which would cover the results.
    box.current?.blur()
    act(written)
  }

  /** Puts in the box what was copied. If it is surely a location, there is nothing else to press. */
  const take = (copied: string) => {
    write(copied)
    const content = readLocationText(copied)
    if (content.kind === 'coordinates' || (content.kind === 'code' && content.certain)) act(content)
    else if (content.kind === 'code') setMessage('Escribe detrás su ciudad. Si está cerca de ti, pulsa Buscar.')
  }

  const paste = async () => {
    const copied = await readCopiedText()
    if (copied) {
      take(copied)
      return
    }
    setMessage(copied === ''
      ? 'No hay ningún texto copiado.'
      : 'No se ha podido leer lo que has copiado. Mantén pulsado el cuadro y elige Pegar.')
    box.current?.focus()
  }

  const onPaste = (event: ClipboardEvent) => {
    const copied = event.clipboardData.getData('text').trim()
    // Anything else is written where the user is, as in any box.
    if (['name', 'wrong'].includes(readLocationText(copied).kind)) return
    event.preventDefault()
    take(copied)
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
    const orElse = start ? 'guarda el sitio sin ubicación' : 'añade la ubicación más tarde'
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
      title={result && searched ? `Guardar «${searched}» sin ubicación` : 'Escribirlo a mano'}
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
        <form className="field" onSubmit={submit}>
          <div className="tag-entry">
            <input
              ref={box}
              type="search"
              aria-label="Nombre o Plus Code"
              placeholder="Nombre o Plus Code"
              autoComplete="off"
              enterKeyHint="search"
              value={text}
              onChange={(event) => { write(event.target.value) }}
              onPaste={onPaste}
            />
            {!text || isOutside
              ? <button type="button" className="secondary paste" onClick={() => { void paste() }}>Pegar</button>
              : (
                <button type="submit" className="secondary" disabled={!text.trim() || busy === 'searching'}>Buscar</button>
              )}
          </div>
          <p className="hint" aria-live="polite">{describe()}</p>
        </form>
        {start && saved.length > 0 && (
          <section className="place-list search-results">
            <h2>Ya lo tienes guardado</h2>
            <PlaceRows
              places={saved}
              categories={start.categories}
              onOpen={({ id: opened }) => {
                const place = start.places.find((other) => other.id === opened)
                if (place) start.onOpenSaved(place)
              }}
            />
          </section>
        )}
        {places.length > 0 && (
          <section className="place-list search-results">
            <h2>
              Resultados de{' '}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>
            </h2>
            <ul>
              {places.map((place, i) => {
                const { label, icon } = describeKind(place)
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => {
                        choose({ ...place.location, label: place.address }, { title: place.name }, place)
                      }}
                    >
                      {icon ? <CategoryIcon name={icon} /> : <Icon path={ICONS.places} />}
                      <span className="row">
                        <span className="row-text">
                          <strong>{place.name}</strong>
                          <span>{[label, place.address].filter(Boolean).join(' · ')}</span>
                        </span>
                        {position && (
                          <span className="row-side">{formatDistance(distanceBetween(position, place.location))}</span>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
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
