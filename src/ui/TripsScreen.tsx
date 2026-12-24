import type { City, Mark, Trip } from '../domain/trip'
import { CountryList } from './CountryList'
import { TravelSummary } from './TravelSummary'
import { TripList } from './TripList'

const PARTS = { summary: 'Resumen', trips: 'Viajes', countries: 'Países' }

/** What is remembered of the tab while something else is open. */
export interface TripsState {
  part: keyof typeof PARTS
  query: string
  countryQuery: string
  onlyVisited: boolean
}

/** The tab as it opens. */
export const NEW_TRIPS_STATE: TripsState = { part: 'summary', query: '', countryQuery: '', onlyVisited: false }

interface TripsScreenProps {
  trips: Trip[]
  marks: Mark[]
  home?: City
  state: TripsState
  onStateChange: (change: Partial<TripsState>) => void
  onOpenTrip: (id: string) => void
  onOpenCountry: (code: string) => void
  onOpenMap: () => void
  onChooseHome: () => void
}

/** Trips already made: their summary, the list and the countries. */
export function TripsScreen(props: TripsScreenProps) {
  const { trips, marks, home, state, onStateChange, onOpenTrip, onOpenCountry, onOpenMap, onChooseHome } = props

  const renderPart = () => {
    if (state.part === 'countries') {
      return (
        <CountryList
          trips={trips}
          marks={marks}
          query={state.countryQuery}
          onQueryChange={(countryQuery) => { onStateChange({ countryQuery }) }}
          onlyVisited={state.onlyVisited}
          onOnlyVisitedChange={(onlyVisited) => { onStateChange({ onlyVisited }) }}
          onOpen={onOpenCountry}
        />
      )
    }
    if (trips.length === 0 && (state.part === 'trips' || marks.length === 0)) {
      return (
        <p className="empty">
          Todavía no hay viajes. Pulsa el botón + para añadir el primero, o marca en «Países» los que ya conoces.
        </p>
      )
    }
    return state.part === 'summary'
      ? <TravelSummary trips={trips} marks={marks} home={home} onOpenMap={onOpenMap} onChooseHome={onChooseHome} />
      : (
        <TripList
          trips={trips}
          query={state.query}
          onQueryChange={(query) => { onStateChange({ query }) }}
          onOpen={({ id }) => { onOpenTrip(id) }}
        />
      )
  }

  return (
    <main className="list-screen trips-screen">
      <div className="list-header">
        <h1>Viajes</h1>
      </div>
      <div className="segments" role="group" aria-label="Qué se ve">
        {Object.entries(PARTS).map(([part, label]) => (
          <button
            key={part}
            type="button"
            aria-pressed={part === state.part}
            onClick={() => { onStateChange({ part: part as keyof typeof PARTS }) }}
          >
            {label}
          </button>
        ))}
      </div>
      {renderPart()}
    </main>
  )
}
