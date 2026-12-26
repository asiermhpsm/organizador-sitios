import { Fragment } from 'react'
import { formatCoordinates } from '../domain/coordinates'
import { describeLocation } from '../domain/describe'
import { distanceBetween, formatDistance } from '../domain/distance'
import { cleanLocation, isSamePoint } from '../domain/locationText'
import type { Coordinates, PlaceLocation } from '../domain/place'
import { NEAR_USER_ADVICE, type PlusCodeReading } from '../domain/plusCodeReading'
import { Icon, ICONS } from './Icon'
import { LocationMap } from './LocationMap'
import { TownChoice } from './TownChoice'

/** What is known of the last location that was chosen, and is not saved. */
export interface LocationNote {
  point: Coordinates
  /** What it is, if it has no name of its own. */
  title?: string
  detail?: string
  /** The Plus Code where it comes from. */
  reading?: PlusCodeReading
}

interface PlaceLocationsProps {
  locations: PlaceLocation[]
  note?: LocationNote
  /** Where the user is, if known. */
  position?: Coordinates
  /** Whether the title is seen even with only one location. */
  titled: boolean
  /** Whether another one can be added from here. */
  adding: boolean
  /** Opens the search of a location, by its position among them. After the last one, a new one is added. */
  onSearch: (at: number) => void
  /** The Plus Code is of another town. */
  onTownChange: (at: number, reading: PlusCodeReading) => void
}

/** Button to look for one more location. */
export function AddLocation({ onPress }: { onPress: () => void }) {
  return (
    <button type="button" className="add-location" onClick={onPress}>
      <Icon path={ICONS.add} />
      Añadir otra ubicación
    </button>
  )
}

/** Locations of a place: where each one is, and how to change it. */
export function PlaceLocations(props: PlaceLocationsProps) {
  const { locations, note, position, titled, adding, onSearch, onTownChange } = props
  const several = locations.length > 1
  const noted = note ? locations.findIndex((location) => isSamePoint(location, note.point)) : -1
  const reading = noted < 0 ? undefined : note?.reading

  const rows = locations.map((location, i) => {
    const known = i === noted ? note : undefined
    const { label } = cleanLocation(location)
    const title = label ?? known?.title ?? describeLocation(cleanLocation(location))
    const distance = position && `A ${formatDistance(distanceBetween(position, location))} de ti`
    return (
      <Fragment key={i}>
        <span className="row-text">
          <span>{title}</span>
          {' '}
          <span>{known?.detail ?? distance}</span>
        </span>
        <button
          type="button"
          aria-label={several ? `Cambiar ${title}${label ? ` ${formatCoordinates(location)}` : ''}` : 'Cambiar la ubicación'}
          onClick={() => { onSearch(i) }}
        >
          Cambiar
        </button>
      </Fragment>
    )
  })

  return (
    <section className="field" aria-label={several ? 'Ubicaciones' : 'Ubicación'}>
      {(titled || several) && <h2>{several ? 'Ubicaciones' : 'Ubicación'}</h2>}
      {locations.length === 0 && (
        <button type="button" className="secondary locate" onClick={() => { onSearch(0) }}>
          <Icon path={ICONS.places} />
          Añadir ubicación
        </button>
      )}
      {locations.length > 0 && (
        <div className={several ? 'location-list' : 'location-card'}>
          <LocationMap points={locations} />
          {several ? <ul>{rows.map((row) => <li key={row.key}>{row}</li>)}</ul> : <div className="location-row">{rows}</div>}
        </div>
      )}
      {reading && (
        <div className="location-advice">
          {reading.isNearUser && <p className="hint">{NEAR_USER_ADVICE}</p>}
          <TownChoice reading={reading} near={position} onChange={(next) => { onTownChange(noted, next) }} />
        </div>
      )}
      {adding && locations.length > 0 && <AddLocation onPress={() => { onSearch(locations.length) }} />}
    </section>
  )
}
