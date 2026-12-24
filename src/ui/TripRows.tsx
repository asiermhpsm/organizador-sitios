import { tripTitle, type Trip } from '../domain/trip'
import { Thumbnail } from './Thumbnail'

interface TripRowsProps {
  trips: Trip[]
  /** What is written under the name of each trip. It can be empty. */
  describe: (trip: Trip) => string
  onOpen: (trip: Trip) => void
}

/** Summary of each trip. Pressing one opens it. */
export function TripRows({ trips, describe, onOpen }: TripRowsProps) {
  return (
    <ul>
      {trips.map((trip) => {
        const details = describe(trip)
        return (
          <li key={trip.id}>
            <button type="button" onClick={() => { onOpen(trip) }}>
              <span className="row">
                <span className="row-text">
                  <strong>{tripTitle(trip)}</strong>
                  {details && <span>{details}</span>}
                </span>
                <Thumbnail photos={trip.photos} />
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
