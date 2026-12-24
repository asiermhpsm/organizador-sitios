import type { Category } from '../domain/category'
import { formatDistance, type NearbyPlace } from '../domain/distance'
import { describeSpot, type Spot } from '../domain/spot'
import { Icon, ICONS } from './Icon'
import { SpotIcon } from './SpotIcon'
import { Thumbnail } from './Thumbnail'

interface PlaceRowsProps {
  places: NearbyPlace<Spot>[]
  categories: Category[]
  onOpen: (spot: Spot) => void
  /** Shows an arrow, for when it is not evident that they can be pressed. */
  arrow?: boolean
}

/** Summary of each place, or idea with a shop. Pressing one opens it. */
export function PlaceRows({ places, categories, onOpen, arrow }: PlaceRowsProps) {
  return (
    <ul>
      {places.map(({ place, distance }) => {
        const { kind, details, state, done } = describeSpot(place, categories)
        return (
          <li key={place.id}>
            <button type="button" onClick={() => { onOpen(place) }}>
              <SpotIcon spot={place} categories={categories} />
              <span className="row">
                <span className="row-text">
                  <strong>{place.name}</strong>
                  <span>{[kind, ...details].join(' · ')}</span>
                </span>
                <span className="row-side">
                  {distance !== undefined && <span>{formatDistance(distance)}</span>}
                  <span className={done ? 'state' : 'state pending'}>{state}</span>
                </span>
                <Thumbnail photos={place.photos} />
                {arrow && <Icon path={ICONS.forward} />}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
