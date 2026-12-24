import type { Category } from '../domain/category'
import { joinWords } from '../domain/describe'
import type { Place } from '../domain/place'
import { describeCountries, tripTitle, type Trip } from '../domain/trip'
import { describeTripDates } from '../domain/tripDates'
import { placesOfTrip } from '../domain/tripPlaces'
import { Icon, ICONS } from './Icon'
import { PlaceRows } from './PlaceRows'

interface TripScreenProps {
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

/** What is known about a trip, with the places of the app that were visited in it. */
export function TripScreen(props: TripScreenProps) {
  const { trip, places, categories, backLabel, onBack, onEdit, onOpenPlace, onChoosePlaces } = props
  const title = tripTitle(trip)
  const countries = describeCountries(trip)
  const visited = placesOfTrip(trip, places)
  const subtitle = [countries !== title && countries, trip.dates ? describeTripDates(trip.dates) : 'Sin fecha']

  return (
    <>
      <header className="top-bar">
        <button type="button" className="back" onClick={onBack}>
          <Icon path={ICONS.back} />
          {backLabel}
        </button>
        <button type="button" onClick={onEdit}>Editar</button>
      </header>
      <main className="stack">
        <div>
          <h1>{title}</h1>
          <p className="subtitle">{subtitle.filter(Boolean).join(' · ')}</p>
        </div>
        {/* Without a name, they are already the title. */}
        {trip.name && trip.cities.length > 0 && (
          <dl>
            <div>
              <dt>Ciudades</dt>
              <dd>{joinWords(trip.cities.map(({ name }) => name))}</dd>
            </div>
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
      </main>
    </>
  )
}
