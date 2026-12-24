import type { Category } from '../domain/category'
import type { SimilarPlace } from '../domain/duplicates'
import type { Place } from '../domain/place'
import { PlaceRows } from './PlaceRows'

interface SimilarPlacesProps {
  similar: SimilarPlace[]
  categories: Category[]
  /** How many locations are written. */
  locationCount: number
  onOpen: (place: Place) => void
  /** Adds what is written to a saved place, as more locations. */
  onJoin: (place: Place) => void
  /** Whether the locations written cannot be added now. */
  busy: boolean
}

/** Warns that the place being written may already be saved. It never prevents from saving it. */
export function SimilarPlaces({ similar, categories, locationCount, onOpen, onJoin, busy }: SimilarPlacesProps) {
  const title = similar.length > 1 ? 'Ya tienes sitios parecidos' : 'Ya tienes un sitio parecido'

  return (
    <section className={similar.length > 0 ? 'similar place-list' : 'similar nothing'}>
      <p role="status">{similar.length > 0 && title}</p>
      {similar.map(({ place, distance, isBranch }) => (
        <div key={place.id}>
          <PlaceRows
            places={[{ place, distance }]}
            categories={categories}
            onOpen={() => { onOpen(place) }}
            arrow
            fromElsewhere
          />
          {isBranch && (
            <button type="button" className="primary" disabled={busy} onClick={() => { onJoin(place) }}>
              {`Añadir ${locationCount > 1 ? 'estas ubicaciones' : 'esta ubicación'} a «${place.name}»`}
            </button>
          )}
        </div>
      ))}
    </section>
  )
}
