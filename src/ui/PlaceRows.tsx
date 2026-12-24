import { findCategory, type Category } from '../domain/category'
import { PRICE_LABELS } from '../domain/describe'
import { formatDistance, type NearbyPlace } from '../domain/distance'
import { CategoryIcon, Icon, ICONS } from './Icon'

interface PlaceRowsProps {
  places: NearbyPlace[]
  categories: Category[]
  onOpen: (id: string) => void
  /** Shows an arrow, for when it is not evident that they can be pressed. */
  arrow?: boolean
}

/** Summary of each place. Pressing one opens it. */
export function PlaceRows({ places, categories, onOpen, arrow }: PlaceRowsProps) {
  return (
    <ul>
      {places.map(({ place: { id, name, categoryId, price, rating, visited }, distance }) => {
        const category = findCategory(categories, categoryId)
        const summary = [category.name, price && PRICE_LABELS[price], rating && `★ ${String(rating)}`]
        return (
          <li key={id}>
            <button type="button" onClick={() => { onOpen(id) }}>
              <CategoryIcon name={category.icon} />
              <span className="row">
                <span className="row-text">
                  <strong>{name}</strong>
                  <span>{summary.filter(Boolean).join(' · ')}</span>
                </span>
                <span className="row-side">
                  {distance !== undefined && <span>{formatDistance(distance)}</span>}
                  <span className={visited ? 'state' : 'state pending'}>
                    {visited ? 'Visitado' : 'Pendiente'}
                  </span>
                </span>
                {arrow && <Icon path={ICONS.forward} />}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
