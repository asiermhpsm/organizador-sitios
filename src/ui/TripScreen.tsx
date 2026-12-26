import { useState, type ReactNode } from 'react'
import { setTripRating } from '../data/trips'
import type { Category } from '../domain/category'
import type { Place } from '../domain/place'
import { describeCities, describeCountries, isTown, tripTitle, type Trip } from '../domain/trip'
import { describeTripDates } from '../domain/tripDates'
import { placesOfTrip } from '../domain/tripPlaces'
import { Stars } from './Choices'
import { Icon, ICONS } from './Icon'
import { Photos } from './Photos'
import { PhotoViewer } from './PhotoViewer'
import { PlaceRows } from './PlaceRows'
import { useAction } from './useAction'

interface TripScreenProps {
  /** What goes over the page, if there is anything to say. */
  notice?: ReactNode
  trip: Trip
  places: Place[]
  categories: Category[]
  /** Name of the screen that "back" opens. */
  backLabel: string
  onBack: () => void
  onEdit: () => void
  onOpenPlace: (id: string) => void
  onChoosePlaces: () => void
}

/** What is known about a trip, with the places of the app that were visited in it. The rating is changed here directly. */
export function TripScreen(props: TripScreenProps) {
  const { notice, trip, places, categories, backLabel, onBack, onEdit, onOpenPlace, onChoosePlaces } = props
  const { run, failure } = useAction()
  const [viewing, setViewing] = useState(false)
  const title = tripTitle(trip)
  const countries = describeCountries(trip)
  // Without a name, one or two are already the title.
  const cities = describeCities(trip) === title ? [] : trip.cities
  const details = [
    { label: 'Ciudades', value: describeCities({ cities: cities.filter(isTown) }) },
    { label: 'Otros lugares', value: describeCities({ cities: cities.filter((city) => !isTown(city)) }) },
  ].filter(({ value }) => value)
  const visited = placesOfTrip(trip, places)
  const subtitle = [countries !== title && countries, trip.dates ? describeTripDates(trip.dates) : 'Sin fecha']

  if (trip.photos && viewing) {
    return <PhotoViewer ids={trip.photos} start={0} name={title} onClose={() => { setViewing(false) }} />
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
          <h1>{title}</h1>
          <p className="subtitle">{subtitle.filter(Boolean).join(' · ')}</p>
        </div>
        {trip.photos && <Photos ids={trip.photos} onOpen={() => { setViewing(true) }} />}
        <Stars
          label="Tu valoración"
          value={trip.rating}
          onChange={(rating) => {
            void run(() => setTripRating(trip.id, rating), 'No se ha podido guardar el cambio. Inténtalo de nuevo.')
          }}
        />
        {failure && <p role="alert" className="error">{failure}</p>}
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
        <section className="field">
          <h2>Sitios de Rincones que visitaste</h2>
          {visited.length > 0 && (
            <div className="place-list search-results">
              <PlaceRows
                places={visited.map((place) => ({ place }))}
                categories={categories}
                onOpen={({ id }) => { onOpenPlace(id) }}
              />
            </div>
          )}
          <button type="button" className="link" onClick={onChoosePlaces}>
            {visited.length > 0 ? 'Añadir o quitar sitios' : 'Añadir sitios'}
          </button>
        </section>
        {trip.notes && (
          <section className="field">
            <h2>Notas</h2>
            <p className="notes">{trip.notes}</p>
          </section>
        )}
      </main>
    </>
  )
}
