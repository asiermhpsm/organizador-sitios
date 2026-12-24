import { useEffect, useState } from 'react'
import { countryName } from '../domain/countries'
import { joinWords } from '../domain/describe'
import type { MapView } from '../domain/map'
import { visitedCountries, wantedCountries } from '../domain/travelStats'
import { countCodes, countriesUntil, describeUndated, travelYears } from '../domain/travelYears'
import type { Mark, Trip } from '../domain/trip'
import { Icon, ICONS } from './Icon'
import { WorldMapBox } from './WorldMapBox'

/** Milliseconds that each year stays on the map while they pass on their own. */
const YEAR_MS = 1200

/** How the user left the map. */
export interface WorldMapState {
  view?: MapView
  /** Year that is seen. Absent when the map has every country. */
  year?: number
  /** Whether it is a globe, and not flat. */
  globe?: boolean
}

interface WorldMapScreenProps {
  trips: Trip[]
  marks: Mark[]
  state: WorldMapState
  onOpen: (code: string, state: WorldMapState) => void
  onClose: () => void
}

/** The map of the visited countries in full screen, all at once or year by year. */
export function WorldMapScreen({ trips, marks, state, onOpen, onClose }: WorldMapScreenProps) {
  const [chosenYear, setYear] = useState(state.year)
  const [globe, setGlobe] = useState(state.globe ?? false)
  const [playing, setPlaying] = useState(false)
  const years = travelYears(trips, marks)
  // The trips can have changed since the user left the map.
  const year = years && chosenYear && Math.min(Math.max(chosenYear, years.first), years.last)
  const moment = years && year ? { ...countriesUntil(years, year), years, year } : undefined
  const last = years?.last

  useEffect(() => {
    if (!playing || !year) return
    const timer = setTimeout(() => {
      setYear(year + 1)
      if (year + 1 === last) setPlaying(false)
    }, YEAR_MS)
    return () => { clearTimeout(timer) }
  }, [playing, year, last])

  const show = (next: number | undefined) => {
    setPlaying(false)
    setYear(next)
  }

  const renderYear = ({ years: { first, last: end, undated }, year: shown, added, before }: NonNullable<typeof moment>) => (
    <div className="map-years">
      <p className="year-title">
        <strong>{shown}</strong>
        <span>{countCodes([...added, ...before])} hasta entonces</span>
      </p>
      <p className={added.length > 0 ? 'legend' : 'legend none'}>
        {added.length > 0
          ? `${added.length > 1 ? 'Nuevos' : 'Nuevo'}: ${joinWords(added.map(countryName))}`
          : 'Ningún país nuevo'}
      </p>
      {before.length > 0 && <p className="legend before">Visitados antes: {before.length}</p>}
      {undated.length > 0 && <p className="hint">{describeUndated(undated)}</p>}
      {first < end && (
        <div className="year-controls">
          <button
            type="button"
            aria-label={playing ? 'Pausar' : 'Reproducir'}
            onClick={() => {
              // At the end, it starts again.
              if (!playing && shown === end) setYear(first)
              setPlaying(!playing)
            }}
          >
            <Icon path={playing ? ICONS.pause : ICONS.play} filled={!playing} />
          </button>
          <span>{first}</span>
          <input
            type="range"
            aria-label="Año"
            min={first}
            max={end}
            value={shown}
            onChange={(event) => { show(Number(event.target.value)) }}
          />
          <span>{end}</span>
        </div>
      )}
    </div>
  )

  return (
    <main className="map-screen">
      <div className="list-header">
        <h1>Mapa de viajes</h1>
        <button type="button" aria-label="Cerrar" onClick={onClose}>
          <Icon path={ICONS.remove} />
        </button>
      </div>
      <div className="map-choices">
        {last !== undefined && (
          <div className="segments" role="group" aria-label="Países del mapa">
            <button type="button" aria-pressed={!moment} onClick={() => { show(undefined) }}>Todos</button>
            <button type="button" aria-pressed={Boolean(moment)} onClick={() => { show(year ?? last) }}>Por años</button>
          </div>
        )}
        <div className="segments" role="group" aria-label="Forma del mapa">
          <button type="button" aria-pressed={!globe} onClick={() => { setGlobe(false) }}>Plano</button>
          <button type="button" aria-pressed={globe} onClick={() => { setGlobe(true) }}>Globo</button>
        </div>
      </div>
      <p className="map-notice">Toca un país para abrir su ficha.</p>
      <div className="map-area">
        <WorldMapBox
          visited={moment ? moment.added : [...visitedCountries(trips, marks)]}
          before={moment?.before}
          wanted={moment ? [] : [...wantedCountries(trips, marks)]}
          globe={globe}
          view={state.view}
          onOpen={(code, view) => { onOpen(code, { view, year, globe }) }}
        />
      </div>
      {moment && renderYear(moment)}
    </main>
  )
}
