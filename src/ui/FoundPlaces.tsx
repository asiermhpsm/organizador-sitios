import { distanceBetween, formatDistance } from '../domain/distance'
import { describeKind } from '../domain/foundKind'
import type { FoundPlace } from '../domain/geocoding'
import type { Coordinates } from '../domain/place'
import { CategoryIcon, Icon, ICONS } from './Icon'

interface FoundPlacesProps {
  /** What they are, if there are other results in the screen. */
  title?: string
  places: FoundPlace[]
  /** Where the user is, to say how far they are. */
  position?: Coordinates
  onChoose: (place: FoundPlace) => void
}

/** What was found on the Internet: what each place is and where. Nothing if there are none. */
export function FoundPlaces({ title, places, position, onChoose }: FoundPlacesProps) {
  if (places.length === 0) return null
  const source = (
    <>
      Resultados de{' '}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>
    </>
  )
  return (
    <section className="place-list search-results">
      <h2>{title ?? source}</h2>
      <ul>
        {places.map((place, i) => {
          const { label, icon } = describeKind(place)
          return (
            <li key={i}>
              <button type="button" onClick={() => { onChoose(place) }}>
                {icon ? <CategoryIcon name={icon} /> : <Icon path={ICONS.places} />}
                <span className="row">
                  <span className="row-text">
                    <strong>{place.name}</strong>
                    <span>{[label, place.address].filter(Boolean).join(' · ')}</span>
                  </span>
                  {position && (
                    <span className="row-side">{formatDistance(distanceBetween(position, place.location))}</span>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {title && <p className="hint">{source}</p>}
    </section>
  )
}
