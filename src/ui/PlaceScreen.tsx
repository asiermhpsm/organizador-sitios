import { useState, type ReactNode } from 'react'
import { setRating, setVisited } from '../data/places'
import { findCategory, type Category } from '../domain/category'
import { formatCoordinates } from '../domain/coordinates'
import { describeDetails, describeLocation } from '../domain/describe'
import { formatDistance, nearestFirst } from '../domain/distance'
import { describeToShare, directionsUrl, placePageUrl } from '../domain/maps'
import { locationsOf, type Coordinates, type Place } from '../domain/place'
import { sortTrips, type Trip } from '../domain/trip'
import { describeTripDates } from '../domain/tripDates'
import { tripsToPlace } from '../domain/tripPlaces'
import type { Zone } from '../domain/zone'
import { shareText } from '../platform/share'
import { Stars, VisitedChoice } from './Choices'
import { Icon, ICONS } from './Icon'
import { LocationMap } from './LocationMap'
import { Photos } from './Photos'
import { PhotoViewer } from './PhotoViewer'
import { TripRows } from './TripRows'
import { useAction } from './useAction'

interface PlaceScreenProps {
  /** What goes over the page, if there is anything to say. */
  notice?: ReactNode
  place: Place
  categories: Category[]
  trips: Trip[]
  /** Where the user is, if known. */
  position?: Coordinates
  /** Where the distances are measured from, instead of where the user is. */
  zone?: Zone
  /** Name of the screen that "back" opens. */
  backLabel: string
  onBack: () => void
  onEdit: () => void
  onOpenTrip: (id: string) => void
}

/** Details of a place. The state and the rating are changed here directly. */
export function PlaceScreen(props: PlaceScreenProps) {
  const { notice, place, categories, trips, position, zone, backLabel, onBack, onEdit, onOpenTrip } = props
  const [failed, setFailed] = useState(false)
  // Position of the photo that is seen in full screen.
  const [viewed, setViewed] = useState<number>()
  const [copied, setCopied] = useState(false)
  const sharing = useAction()
  const details = describeDetails(place)
  const visits = sortTrips(tripsToPlace(place.id, trips))
  const { photos } = place
  const locations = nearestFirst(locationsOf(place), zone?.location ?? position)
  const nearest = locations.at(0)
  const subtitle = [
    findCategory(categories, place.categoryId).name,
    !nearest ? 'sin ubicación' : nearest.distance !== undefined
      && `a ${formatDistance(nearest.distance)}${zone ? ` de ${zone.name}` : ''}`,
  ].filter(Boolean).join(' · ')

  const save = (change: Promise<void>) => {
    change.then(() => { setFailed(false) }, () => { setFailed(true) })
  }

  const share = () => {
    setCopied(false)
    void sharing.run(async () => {
      setCopied(await shareText(describeToShare(place.name, nearest?.location)) === 'copied')
    }, 'No se ha podido compartir. Inténtalo de nuevo.')
  }

  if (photos && viewed !== undefined) {
    return <PhotoViewer ids={photos} start={viewed} name={place.name} onClose={() => { setViewed(undefined) }} />
  }

  return (
    <>
      <header className="top-bar">
        <button type="button" className="back" onClick={onBack}>
          <Icon path={ICONS.back} />
          {backLabel}
        </button>
        <button type="button" onClick={onEdit}>Editar</button>
      </header>
      {notice}
      <main className="stack">
        <div>
          <h1>{place.name}</h1>
          <p className="subtitle">{subtitle}</p>
        </div>
        {photos && <Photos ids={photos} onOpen={setViewed} />}
        {nearest && <LocationMap points={locationsOf(place)} />}
        <div className={place.website ? 'links tight' : 'links'}>
          {nearest && (
            <a className="primary" href={directionsUrl(nearest.location)} target="_blank" rel="noreferrer">Cómo llegar</a>
          )}
          <a className="secondary" href={placePageUrl(place.name)} target="_blank" rel="noreferrer">
            Ver en Google Maps
          </a>
          {place.website && (
            <a className="secondary" href={place.website} target="_blank" rel="noreferrer">Web</a>
          )}
          <button type="button" className="secondary" onClick={share}>Compartir</button>
        </div>
        {copied && <p role="status" className="hint">Copiado. Ya puedes pegarlo donde quieras.</p>}
        {sharing.failure && <p role="alert" className="error">{sharing.failure}</p>}
        {locations.length > 1 && (
          <section className="routes">
            <h2>Ubicaciones</h2>
            <ul>
              {locations.map(({ location, distance }) => {
                const name = describeLocation(location)
                const metres = distance !== undefined && formatDistance(distance)
                return (
                  <li key={formatCoordinates(location)}>
                    <a
                      href={directionsUrl(location)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Cómo llegar a ${name}${metres ? ` ${metres}` : ''}`}
                    >
                      <span>{name}</span>
                      {' '}
                      {metres && <span>{metres}</span>}
                      <Icon path={ICONS.locate} />
                    </a>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        <VisitedChoice
          visited={place.visited}
          onChange={(visited) => { save(setVisited(place.id, visited)) }}
        />
        <Stars
          label="Tu valoración"
          value={place.rating}
          onChange={(rating) => { save(setRating(place.id, rating)) }}
        />
        {failed && <p role="alert" className="error">No se ha podido guardar el cambio. Inténtalo de nuevo.</p>}
        {details.length > 0 && (
          <dl>
            {details.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {place.notes && (
          <section className="field">
            <h2>Notas</h2>
            <p className="notes">{place.notes}</p>
          </section>
        )}
        {visits.length > 0 && (
          <section className="field">
            <h2>Viajes en los que lo visitaste</h2>
            <div className="place-list search-results">
              <TripRows
                trips={visits}
                describe={({ dates }) => (dates ? describeTripDates(dates) : 'Sin fecha')}
                onOpen={({ id }) => { onOpenTrip(id) }}
              />
            </div>
          </section>
        )}
      </main>
    </>
  )
}
