import { countCountries, countTrips } from '../domain/describe'
import { summarizeSpain } from '../domain/spain'
import { travelFacts } from '../domain/travelFacts'
import { summarizeTravels, visitedCountries, wantedCountries } from '../domain/travelStats'
import type { City, Mark, Trip } from '../domain/trip'
import { Icon, ICONS } from './Icon'
import { useScrollMemory } from './useScrollMemory'
import { WorldMapBox } from './WorldMapBox'

interface TravelSummaryProps {
  trips: Trip[]
  marks: Mark[]
  /** City where the user lives, if known. */
  home?: City
  onOpenMap: () => void
  onChooseHome: () => void
  onOpenSpain: () => void
  onShare: () => void
}

/** Map and figures of where the user has been. */
export function TravelSummary(props: TravelSummaryProps) {
  const { trips, marks, home, onOpenMap, onChooseHome, onOpenSpain, onShare } = props
  const visited = [...visitedCountries(trips, marks)]
  const wanted = [...wantedCountries(trips, marks)]
  const stats = summarizeTravels(trips, marks)
  const facts = travelFacts(trips, home)
  const summary = useScrollMemory<HTMLDivElement>('summary')
  const figures = [
    { label: 'Continentes', value: stats.continentCount },
    ...(stats.territories > 0 ? [{ label: 'Otros territorios', value: stats.territories }] : []),
    { label: 'Ciudades', value: stats.cities },
    ...(stats.otherPlaces > 0 ? [{ label: 'Otros lugares', value: stats.otherPlaces }] : []),
    { label: 'Viajes', value: stats.trips },
    ...(stats.exactTrips > 0
      ? [{ label: `Días fuera, en ${countTrips(stats.exactTrips)} con fechas exactas`, value: stats.days }]
      : []),
  ]

  return (
    <div className="travel-summary" ref={summary}>
      <div className="world">
        <div
          role="img"
          aria-label={`Mapa del mundo con ${countCountries(stats.countries)} en rojo${
            wanted.length > 0 ? ` y ${String(wanted.length)} en azul, donde quieres ir` : ''}`}
        >
          <WorldMapBox visited={visited} wanted={wanted} />
        </div>
        <div className="world-foot">
          <div className="legends">
            <span className="legend">Visitado</span>
            {wanted.length > 0 && <span className="legend wanted">Quiero ir</span>}
          </div>
          <button type="button" onClick={onOpenMap}>
            <Icon path={ICONS.enlarge} />
            Ampliar
          </button>
        </div>
      </div>
      <section>
        <p className="big-figure">{countCountries(stats.countries)}</p>
        <p className="subtitle">El {stats.percentage} % de los 195 del mundo</p>
        <dl>
          {figures.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value.toLocaleString('es')}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h2>Continentes</h2>
        <ul className="continents">
          {stats.continents.map(({ name, visited: count, total }) => (
            <li key={name}>
              <span>{name}</span>
              <span>{total > 0 ? `${String(count)} de ${String(total)}` : 'Visitada'}</span>
              <span className="bar" aria-hidden="true">
                <span style={{ width: `${String(total > 0 ? (count / total) * 100 : 100)}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </section>
      {facts.length > 0 && (
        <section>
          <h2>Datos curiosos</h2>
          <dl>
            {facts.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {stats.cities + stats.otherPlaces > 0 && (
            <button type="button" className="link" onClick={onChooseHome}>
              {home ? `Cambiar mi ciudad (${home.name})` : 'Elegir mi ciudad para saber lo más lejos de casa'}
            </button>
          )}
        </section>
      )}
      <ul className="summary-links">
        <li>
          <button type="button" onClick={onOpenSpain}>
            <span>España por provincias</span>
            <span className="state">{summarizeSpain(trips, marks).provinces} de 50</span>
            <Icon path={ICONS.forward} />
          </button>
        </li>
        <li>
          <button type="button" onClick={onShare}>
            <span>Imagen para compartir</span>
            <Icon path={ICONS.forward} />
          </button>
        </li>
      </ul>
    </div>
  )
}
