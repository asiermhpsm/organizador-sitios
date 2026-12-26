import { useState, type ReactNode } from 'react'
import { describeDestination, searchDestinations, withoutListed, type Destination, type ListedCity } from '../domain/cities'
import { findCountry } from '../domain/countries'
import type { FoundPlace } from '../domain/geocoding'
import { WRONG_COORDINATES } from '../domain/locationForm'
import { readLocationText, type LocationText } from '../domain/locationText'
import { placePageUrl } from '../domain/maps'
import type { Coordinates } from '../domain/place'
import type { PlusCode } from '../domain/plusCode'
import { describeProblem, type PlusCodeReading } from '../domain/plusCodeReading'
import { findPlaces, type SearchResult } from '../platform/geocoder'
import { countryAt, readPlusCode } from '../platform/plusCodes'
import { ActionLink } from './Actions'
import { FoundPlaces } from './FoundPlaces'
import { Icon, ICONS } from './Icon'
import { LocationBox } from './LocationBox'
import { PointForm, type TripPoint } from './PointForm'
import { useRequest } from './useRequest'

/** What each search is for: the places of a trip, the city where the user lives, or a zone to see what is near it. */
const PURPOSES = {
  trip: {
    title: 'Dónde', label: 'Lugar o Plus Code', listed: 'Ciudades y países', found: 'Otros lugares, por internet',
  },
  home: { title: 'Tu ciudad', label: 'Ciudad', listed: 'Ciudades', found: 'Pueblos, por internet' },
  zone: {
    title: 'Otra zona', label: 'Ciudad, barrio o dirección', listed: 'Ciudades', found: 'Otros lugares, por internet',
  },
}

interface DestinationScreenProps {
  /** Every city, `error` if the list could not be read, and absent while it is read. */
  cities?: ListedCity[] | 'error'
  /** For anything but a trip, only one thing is chosen, by its name. */
  purpose?: keyof typeof PURPOSES
  /**
   * Where the trip was, or the user is, if known: it chooses between towns of the same name in a Plus Code. In the
   * search of a zone, what is around goes first.
   */
  near?: Coordinates
  /** What the trip already has. */
  chosen?: ReactNode
  onAdd: (destination: Destination) => void
  onDone: () => void
}

/** What is written, and what was found with it on the Internet. */
interface Search {
  text: string
  result?: SearchResult
  /** Point of a Plus Code or some coordinates, which needs a name. */
  point?: TripPoint
}

const EMPTY: Search = { text: '' }

/**
 * Looks for the cities, countries and other places of a trip, one after another, or for a single city or zone.
 * It only searches on the Internet when the user asks.
 */
export function DestinationScreen(props: DestinationScreenProps) {
  const { cities, purpose = 'trip', near, chosen, onAdd, onDone } = props
  const { title, label, listed: listedTitle, found: foundTitle } = PURPOSES[purpose]
  const isTrip = purpose === 'trip'
  const [{ text, result, point }, setSearch] = useState(EMPTY)
  // The name with which the user went to Google Maps, for when they come back with a code.
  const [asked, setAsked] = useState<string>()
  const { busy, message, setMessage, begin } = useRequest<'searching'>()
  const list = Array.isArray(cities) ? cities : []
  const listed = searchDestinations(list, text, isTrip ? undefined : [])
  const written = readLocationText(text)
  const found = result && 'places' in result
    // The country of everything in a trip has to be known, and that of the home.
    ? withoutListed(result.places.filter(({ country }) => purpose === 'zone' || findCountry(country ?? '')), list, listed)
    : []

  const write = (value: string) => {
    begin()
    setSearch({ text: value })
  }

  const add = (destination: Destination) => {
    write('')
    setAsked(undefined)
    onAdd(destination)
  }

  const addFound = (
    { name, location, country = '', isTown, address }: Omit<FoundPlace, 'address' | 'tag'> & Partial<FoundPlace>,
  ) => {
    add({ city: { name, ...(!isTown && isTrip && { kind: 'place' }), location, country }, region: address })
  }

  const showPoint = async (location: Coordinates, reading?: PlusCodeReading) => {
    const isLast = begin('searching')
    const country = reading?.country ?? await countryAt(location)
    if (isLast()) setSearch((current) => ({ text: current.text, point: { location, country, reading } }))
  }

  const read = async (code: PlusCode) => {
    const isLast = begin('searching', 'Leyendo el Plus Code...')
    const reading = await readPlusCode(code, near, false)
    if (!isLast()) return
    if ('problem' in reading) setMessage(describeProblem(reading))
    else await showPoint(reading.location, reading)
  }

  const find = async (name: string) => {
    const isLast = begin('searching', 'Buscando...')
    setSearch({ text })
    const answer = await findPlaces(name, purpose === 'zone' ? near : undefined, purpose === 'home')
    if (isLast()) setSearch({ text, result: answer })
  }

  const search = (content: LocationText) => {
    if (content.kind === 'code') void read(content.code)
    else if (content.kind === 'coordinates') void showPoint(content.location)
    else if (content.kind === 'wrong') setMessage(WRONG_COORDINATES)
    else void find(content.name)
  }

  const describe = () => {
    if (message) return message
    if (result && 'problem' in result) {
      const reason = result.problem === 'offline' ? 'Para buscar en internet hace falta conexión.' : 'El buscador no responde.'
      return isTrip
        ? `${reason} Pega un Plus Code o añade solo el país y completa el viaje más tarde.`
        : `${reason} Inténtalo más tarde o elige una ciudad cercana de la lista.`
    }
    if (result) {
      if (found.length > 0) return ''
      if (listed.length > 0) return 'En internet no hay nada más.'
      return `No hay resultados. Revisa cómo está escrito${isTrip ? ' o pega su Plus Code de Google Maps' : ''}.`
    }
    if (cities === 'error') {
      return 'No se ha podido abrir la lista de ciudades. '
        + `${{ trip: 'Puedes añadir países. Para lo demás', home: 'Escribe la tuya', zone: 'Escribe la zona' }[purpose]}, pulsa Buscar y se mirará en internet.`
    }
    if (!cities) return 'Abriendo la lista de ciudades...'
    if (written.kind !== 'name' || !written.name) return ''
    return `${listed.length > 0 ? 'Si no es ninguno de estos' : 'No está en la lista de la app'}, pulsa Buscar y se mirará en internet.`
  }

  return (
    <>
      <header className="top-bar form-bar">
        {isTrip ? <span /> : <button type="button" onClick={onDone}>Cancelar</button>}
        <h1>{title}</h1>
        {isTrip ? <button type="button" onClick={onDone}>Hecho</button> : <span />}
      </header>
      <main className="stack destinations">
        <LocationBox
          label={label}
          text={text}
          hint={describe()}
          onHint={setMessage}
          onWrite={write}
          onSearch={search}
          searching={busy === 'searching'}
          isOutside={asked !== undefined && text === asked}
          onlyNames={!isTrip}
          townAdvice="Escribe detrás su ciudad y pulsa Buscar."
          autoFocus
        />
        {chosen}
        {point && (
          <PointForm
            point={point}
            initialName={asked ?? ''}
            near={near}
            onTownChange={(reading) => { void showPoint(reading.location, reading) }}
            onAdd={(name) => { addFound({ ...point, name }) }}
          />
        )}
        {listed.length > 0 && (
          <section className="place-list search-results">
            <h2>{listedTitle}</h2>
            <ul>
              {listed.map((destination, i) => (
                <li key={i}>
                  <button type="button" onClick={() => { add(destination) }}>
                    <Icon path={ICONS.places} />
                    <span className="row">
                      <span className="row-text">
                        <strong>{'city' in destination ? destination.city.name : destination.country.name}</strong>
                        <span>{describeDestination(destination)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <FoundPlaces
          title={foundTitle}
          places={found}
          onChoose={addFound}
        />
        {result && isTrip && (
          <section className="actions">
            <h2>¿No está?</h2>
            <ActionLink
              icon={ICONS.map}
              title={`Buscar «${text.trim()}» en Google Maps`}
              detail="Copia allí su Plus Code y pégalo arriba"
              href={placePageUrl(text.trim())}
              onPress={() => { setAsked(text) }}
            />
          </section>
        )}
      </main>
    </>
  )
}
