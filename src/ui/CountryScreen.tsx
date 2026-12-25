import { setMark } from '../data/marks'
import { CONTINENT_NAMES, type Country } from '../domain/countries'
import { countTrips } from '../domain/describe'
import { fixedCountries, visitedCountries, visitsTo, wantedCountries } from '../domain/travelStats'
import { describeCities, isTown, sortTrips, type Mark, type Trip } from '../domain/trip'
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
  const wanted = wantedCountries(trips, marks).has(code)
  const visits = visitsTo(code, sortTrips(trips))
  const [first, last] = [visits.first, visits.last].map((date) => date && describeMonth(date))
  const details = [
    { label: 'Primera vez', value: first },
    { label: 'Última vez', value: last === first ? undefined : last },
    { label: 'Ciudades', value: describeCities({ cities: visits.cities.filter(isTown) }) },
    { label: 'Otros lugares', value: describeCities({ cities: visits.cities.filter((city) => !isTown(city)) }) },
  ].filter(({ value }) => value)
  const state = visits.trips.length > 0
    ? countTrips(visits.trips.length)
    : visited ? 'Visitado' : wanted ? 'Quiero ir' : 'Sin visitar'

  const mark = (next?: Mark['state']) => {
    void run(() => setMark(code, next), 'No se ha podido guardar el cambio. Inténtalo de nuevo.')
  }

  const renderMarks = () => {
    if (fixedCountries(trips, marks).has(code)) {
      return <p className="hint">Sale como visitado porque tiene provincias marcadas.</p>
    }
    return (
      <div className="links">
        <button
          type="button"
          className="secondary"
          disabled={working}
          onClick={() => { mark(visited ? undefined : 'visited') }}
        >
          {visited ? 'Quitar de visitados' : 'Marcar como visitado'}
        </button>
        {!visited && (
          <button type="button" className="secondary" disabled={working} onClick={() => { mark(wanted ? undefined : 'wanted') }}>
            {wanted ? 'Ya no quiero ir' : 'Quiero ir'}
          </button>
        )}
      </div>
    )
  }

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
            wanted={wanted ? [code] : []}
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
        ) : renderMarks()}
      </main>
    </>
  )
}
