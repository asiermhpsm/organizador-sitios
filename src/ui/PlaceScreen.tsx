import { useState } from 'react'
import { setRating, setVisited } from '../data/places'
import { findCategory, type Category } from '../domain/category'
import { describeDetails } from '../domain/describe'
import type { Place } from '../domain/place'
import { Stars, VisitedChoice } from './Choices'
import { Icon, ICONS } from './Icon'

interface PlaceScreenProps {
  place: Place
  categories: Category[]
  onBack: () => void
  onEdit: () => void
}

/** Details of a place. The state and the rating are changed here directly. */
export function PlaceScreen({ place, categories, onBack, onEdit }: PlaceScreenProps) {
  const [failed, setFailed] = useState(false)
  const details = describeDetails(place)

  const save = (change: Promise<void>) => {
    change.then(() => { setFailed(false) }, () => { setFailed(true) })
  }

  return (
    <>
      <header className="top-bar">
        <button type="button" className="back" onClick={onBack}>
          <Icon path={ICONS.back} />
          Sitios
        </button>
        <button type="button" onClick={onEdit}>Editar</button>
      </header>
      <main className="stack">
        <div>
          <h1>{place.name}</h1>
          <p className="subtitle">
            {findCategory(categories, place.categoryId).name}
            {!place.location && ' · sin ubicación'}
          </p>
        </div>
        {place.website && (
          <a className="secondary" href={place.website} target="_blank" rel="noreferrer">Web</a>
        )}
        <VisitedChoice
          visited={place.visited}
          onChange={(visited) => { save(setVisited(place.id, visited)) }}
        />
        <Stars
          label="Tu valoración"
          value={place.rating}
          onChange={(rating) => { save(setRating(place.id, rating)) }}
        />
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
        {place.notes && (
          <section className="field">
            <h2>Notas</h2>
            <p className="notes">{place.notes}</p>
          </section>
        )}
      </main>
    </>
  )
}
