import { useState } from 'react'
import { markCountry } from '../data/marks'
import { CONTINENT_NAMES, COUNTRIES, type Continent, type Country } from '../domain/countries'
import { countTrips } from '../domain/describe'
import { normalizeText } from '../domain/text'
import { visitedCountries } from '../domain/travelStats'
import type { Mark, Trip } from '../domain/trip'
import { Icon, ICONS } from './Icon'
import { SearchBox } from './SearchBox'

interface CountryListProps {
  trips: Trip[]
  marks: Mark[]
  query: string
  onQueryChange: (query: string) => void
  onlyVisited: boolean
  onOnlyVisitedChange: (onlyVisited: boolean) => void
  onOpen: (code: string) => void
}

/** Every country by continent, to mark those already visited, and the other territories at the end. */
export function CountryList(props: CountryListProps) {
  const { trips, marks, query, onQueryChange, onlyVisited, onOnlyVisitedChange, onOpen } = props
  const [failed, setFailed] = useState(false)
  const visited = visitedCountries(trips, marks)
  const tripCounts = new Map<string, number>()
  for (const code of trips.flatMap(({ countries }) => countries)) tripCounts.set(code, (tripCounts.get(code) ?? 0) + 1)

  const groups = [
    ...Object.entries(CONTINENT_NAMES).map(([continent, name]) => ({
      name, countries: COUNTRIES.filter((country) => country.counts && country.continent === continent as Continent),
    })),
    { name: 'Otros territorios', countries: COUNTRIES.filter(({ counts }) => !counts) },
  ].map(({ name, countries }) => ({
    name,
    summary: `${String(countries.filter(({ code }) => visited.has(code)).length)} de ${String(countries.length)}`,
    shown: countries.filter((country) => normalizeText(country.name).includes(normalizeText(query))
      && (!onlyVisited || visited.has(country.code))),
  })).filter(({ shown }) => shown.length > 0)

  const toggle = ({ code }: Country) => {
    markCountry(code, !visited.has(code)).then(() => { setFailed(false) }, () => { setFailed(true) })
  }

  return (
    <>
      <SearchBox label="Buscar un país" value={query} onChange={onQueryChange} />
      <div className="chips quick-filters" role="group" aria-label="Países que se ven">
        {[false, true].map((option) => (
          <button
            key={String(option)}
            type="button"
            aria-pressed={option === onlyVisited}
            onClick={() => { onOnlyVisitedChange(option) }}
          >
            {option ? 'Visitados' : 'Todos'}
          </button>
        ))}
      </div>
      {failed && <p role="alert" className="empty error">No se ha podido guardar el cambio. Inténtalo de nuevo.</p>}
      {groups.length === 0 && (
        <p className="empty">
          {query.trim() ? 'Ningún país coincide con la búsqueda.' : 'Todavía no hay países visitados.'}
        </p>
      )}
      <div className="place-list country-list">
        {groups.map(({ name, summary, shown }) => (
          <section key={name}>
            <div className="group-title">
              <h2>{name}</h2>
              <span>{summary}</span>
            </div>
            <ul>
              {shown.map((country) => {
                const count = tripCounts.get(country.code) ?? 0
                return (
                  <li key={country.code}>
                    <button
                      type="button"
                      className="mark"
                      aria-pressed={visited.has(country.code)}
                      aria-label={`${country.name}, visitado`}
                      // The trips would say otherwise.
                      disabled={count > 0}
                      onClick={() => { toggle(country) }}
                    >
                      <span>{visited.has(country.code) && <Icon path={ICONS.check} />}</span>
                    </button>
                    <button type="button" className="row" onClick={() => { onOpen(country.code) }}>
                      <span className="country-name">{country.name}</span>
                      {count > 0 && <span className="state">{countTrips(count)}</span>}
                      <Icon path={ICONS.forward} />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
