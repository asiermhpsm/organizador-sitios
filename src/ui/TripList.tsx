import { describeCountries, groupByYear, searchTrips, sortTrips, tripTitle, type Trip } from '../domain/trip'
import { describeDatesInYear } from '../domain/tripDates'
import { SearchBox } from './SearchBox'
import { TripRows } from './TripRows'
import { useScrollMemory } from './useScrollMemory'

/** Countries and dates of a trip, without the year, which is written over the trips. */
function describe(trip: Trip): string {
  const countries = describeCountries(trip)
  return [countries !== tripTitle(trip) && countries, trip.dates && describeDatesInYear(trip.dates)]
    .filter(Boolean).join(' · ')
}

interface TripListProps {
  trips: Trip[]
  query: string
  onQueryChange: (query: string) => void
  onOpen: (trip: Trip) => void
}

/** Every trip in a line of time, from the latest to the oldest. */
export function TripList({ trips, query, onQueryChange, onOpen }: TripListProps) {
  const years = groupByYear(sortTrips(searchTrips(trips, query)))
  const list = useScrollMemory<HTMLDivElement>('trips', query)
  return (
    <>
      <SearchBox label="Buscar en tus viajes" value={query} onChange={onQueryChange} />
      {years.length === 0 && <p className="empty">Ningún viaje coincide con la búsqueda.</p>}
      <div className="place-list timeline" ref={list}>
        {years.map(({ year = 'Sin fecha', trips: sameYear }) => (
          <section key={year}>
            <h2>{year}</h2>
            <TripRows trips={sameYear} describe={describe} withFlags onOpen={onOpen} />
          </section>
        ))}
      </div>
    </>
  )
}
