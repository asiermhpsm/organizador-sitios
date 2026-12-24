import { useState } from 'react'
import { setMark } from '../data/marks'
import { countProvinces } from '../domain/describe'
import { COMMUNITIES } from '../domain/provinces'
import { drawProvinces, provincesOfTrips, SPAIN_SIZE, summarizeSpain } from '../domain/spain'
import type { Mark, Trip } from '../domain/trip'
import { Icon, ICONS } from './Icon'
import { useAction } from './useAction'

interface SpainScreenProps {
  trips: Trip[]
  marks: Mark[]
  onBack: () => void
}

/** The provinces of Spain visited, on a map and by communities. Those without trips can be marked by hand. */
export function SpainScreen({ trips, marks, onBack }: SpainScreenProps) {
  const [shapes] = useState(drawProvinces)
  const { run, failure } = useAction()
  const { visited, provinces, communities } = summarizeSpain(trips, marks)
  // The trips would say otherwise.
  const fixed = provincesOfTrips(trips)

  const toggle = (code: string) => {
    if (fixed.has(code)) return
    void run(
      () => setMark(code, visited.has(code) ? undefined : 'visited'),
      'No se ha podido guardar el cambio. Inténtalo de nuevo.',
    )
  }

  return (
    <>
      <header className="top-bar">
        <button type="button" className="back" onClick={onBack}>
          <Icon path={ICONS.back} />
          Resumen
        </button>
      </header>
      <main className="stack">
        <div>
          <h1>España</h1>
          <p className="subtitle">{provinces} de 50 provincias · {communities} de 17 comunidades</p>
        </div>
        <div className="spain-map">
          <svg
            viewBox={`0 0 ${String(SPAIN_SIZE.width)} ${String(SPAIN_SIZE.height)}`}
            role="img"
            aria-label={`Mapa de España con ${countProvinces(provinces)} en rojo`}
          >
            {shapes.map(({ code, path }) => (
              <path
                key={code}
                d={path}
                className={visited.has(code) ? 'visited' : undefined}
                onClick={() => { toggle(code) }}
              />
            ))}
          </svg>
          <p>
            Obra derivada de BDLJE Continua CC-BY 4.0{' '}
            <a href="https://www.ign.es/" target="_blank" rel="noreferrer">ign.es</a>
          </p>
        </div>
        <p className="hint">Las ciudades de tus viajes marcan su provincia. Toca una para marcarla a mano.</p>
        {failure && <p role="alert" className="error">{failure}</p>}
        {COMMUNITIES.map((community) => (
          <section key={community.name} className="field">
            <h2>{community.name}</h2>
            <div className="chips">
              {community.provinces.map(({ code, name }) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={visited.has(code)}
                  disabled={fixed.has(code)}
                  onClick={() => { toggle(code) }}
                >
                  {name}
                </button>
              ))}
            </div>
          </section>
        ))}
      </main>
    </>
  )
}
