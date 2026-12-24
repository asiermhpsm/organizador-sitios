import { markCountry } from '../data/marks'
import { CONTINENT_NAMES, type Country } from '../domain/countries'
import { countTrips, joinWords } from '../domain/describe'
import { visitedCountries, visitsTo } from '../domain/travelStats'
import { sortTrips, type Mark, type Trip } from '../domain/trip'
import { describeMonth, describeTripDates } from '../domain/tripDates'
import { Icon, ICONS } from './Icon'
import { TripRows } from './TripRows'
import { useAction } from './useAction'
import { WorldMapBox } from './WorldMapBox'

interface CountryScreenProps {
  country: Country
  trips: Trip[]
  marks: Mark[]
  /** Name of the screen that "back" opens. */
  backLabel: string
  onBack: () => void
  onOpenTrip: (trip: Trip) => void
}

/** What the user did in a country. */
export function CountryScreen({ country, trips, marks, backLabel, onBack, onOpenTrip }: CountryScreenProps) {
  const { run, working, failure } = useAction()
  const { code, name, continent, counts } = country
  const visited = visitedCountries(trips, marks).has(code)
  const visits = visitsTo(code, sortTrips(trips))
  const [first, last] = [visits.first, visits.last].map((date) => date && describeMonth(date))
  const details = [
    { label: 'Primera vez', value: first },
    { label: 'Última vez', value: last === first ? undefined : last },
    { label: 'Ciudades', value: joinWords(visits.cities.map((city) => city.name)) },
  ].filter(({ value }) => value)
  const state = visits.trips.length > 0 ? countTrips(visits.trips.length) : visited ? 'Visitado' : 'Sin visitar'

  return (
    <>
      <header className="top-bar">
        <button type="button" className="back" onClick={onBack}>
          <Icon path={ICONS.back} />
          {backLabel}
        </button>
      </header>
      <main className="stack">
        <div>
          <h1>{name}</h1>
          <p className="subtitle">{CONTINENT_NAMES[continent]} · {state}</p>
        </div>
        <div className="country-map" role="img" aria-label={`Mapa de ${name}`}>
          <WorldMapBox
            visited={visited ? [code] : []}
            country={code}
            cities={visits.cities.map(({ location }) => location)}
          />
        </div>
        {!counts && <p className="hint">Es un territorio: no cuenta entre los 195 países del mundo.</p>}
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
        {failure && <p role="alert" className="error">{failure}</p>}
        {visits.trips.length > 0 ? (
          <section className="field">
            <h2>Viajes</h2>
            <div className="place-list search-results">
              <TripRows
                trips={visits.trips}
                describe={({ dates }) => (dates ? describeTripDates(dates) : 'Sin fecha')}
                onOpen={onOpenTrip}
              />
            </div>
          </section>
        ) : (
          <button
            type="button"
            className="secondary"
            disabled={working}
            onClick={() => {
              void run(() => markCountry(code, !visited), 'No se ha podido guardar el cambio. Inténtalo de nuevo.')
            }}
          >
            {visited ? 'Quitar de visitados' : 'Marcar como visitado'}
          </button>
        )}
      </main>
    </>
  )
}
