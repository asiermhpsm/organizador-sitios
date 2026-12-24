import { useState } from 'react'
import { setBought } from '../data/ideas'
import { describeIdeaDetails } from '../domain/describe'
import { distanceBetween, formatDistance } from '../domain/distance'
import type { Idea } from '../domain/idea'
import { directionsUrl, placePageUrl } from '../domain/maps'
import type { Coordinates } from '../domain/place'
import { BoughtChoice } from './Choices'
import { Icon, ICONS } from './Icon'

interface IdeaScreenProps {
  idea: Idea
  /** Where the user is, if known. */
  position?: Coordinates
  /** Name of the screen that "back" opens. */
  backLabel: string
  onBack: () => void
  onEdit: () => void
}

/** Details of an idea. Whether it is bought is changed here directly. */
export function IdeaScreen({ idea, position, backLabel, onBack, onEdit }: IdeaScreenProps) {
  const [failed, setFailed] = useState(false)
  const { name, location, shop, website, bought, notes } = idea
  const details = describeIdeaDetails(idea)
  const hasLinks = [location, shop, website].some(Boolean)

  const change = (value: boolean) => {
    setBought(idea.id, value).then(() => { setFailed(false) }, () => { setFailed(true) })
  }

  return (
    <>
      <header className="top-bar">
        <button type="button" className="back" onClick={onBack}>
          <Icon path={ICONS.back} />
          {backLabel}
        </button>
        <button type="button" onClick={onEdit}>Editar</button>
      </header>
      <main className="stack">
        <div>
          <h1>{name}</h1>
          <p className="subtitle">
            {position && location ? `Idea · a ${formatDistance(distanceBetween(position, location))}` : 'Idea'}
          </p>
        </div>
        {hasLinks && (
          <div className="links">
            {location && (
              <a className="primary" href={directionsUrl(location)} target="_blank" rel="noreferrer">Cómo llegar</a>
            )}
            {!location && website && (
              <a className="primary" href={website} target="_blank" rel="noreferrer">Web</a>
            )}
            {shop && (
              <a className="secondary" href={placePageUrl(shop)} target="_blank" rel="noreferrer">
                Ver en Google Maps
              </a>
            )}
            {location && website && (
              <a className="secondary" href={website} target="_blank" rel="noreferrer">Web</a>
            )}
          </div>
        )}
        <BoughtChoice bought={bought} onChange={change} />
        {failed && <p role="alert" className="error">No se ha podido guardar el cambio. Inténtalo de nuevo.</p>}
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
        {notes && (
          <section className="field">
            <h2>Notas</h2>
            <p className="notes">{notes}</p>
          </section>
        )}
      </main>
    </>
  )
}
