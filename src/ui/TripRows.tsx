import { tripFlags, tripTitle, type Trip } from '../domain/trip'
import { Thumbnail } from './Thumbnail'

interface TripRowsProps {
  trips: Trip[]
  /** What is written under the name of each trip. It can be empty. */
  describe: (trip: Trip) => string
  /** Whether the flags of its countries are next to its name. */
  withFlags?: boolean
  onOpen: (trip: Trip) => void
}

/** Summary of each trip. Pressing one opens it. */
export function TripRows({ trips, describe, withFlags, onOpen }: TripRowsProps) {
  return (
    <ul>
      {trips.map((trip) => {
        const details = describe(trip)
        return (
          <li key={trip.id}>
            <button type="button" onClick={() => { onOpen(trip) }}>
              <span className="row">
                <span className="row-text">
                  <strong>
                    {tripTitle(trip)}
                    {/* The countries are already written, so a screen reader does not repeat them. */}
                    {withFlags && <span aria-hidden="true"> {tripFlags(trip)}</span>}
                  </strong>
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
