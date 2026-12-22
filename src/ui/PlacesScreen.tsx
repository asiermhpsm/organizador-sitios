import { findCategory } from '../domain/category'
import { PRICE_LABELS } from '../domain/describe'
import { sortByName } from '../domain/place'
import { CategoryIcon } from './Icon'
import type { Library } from './useLibrary'

interface PlacesScreenProps {
  library: Library
  onOpen: (id: string) => void
}

/** List of saved places. */
export function PlacesScreen({ library, onOpen }: PlacesScreenProps) {
  const { places, categories } = library

  return (
    <main className="list-screen">
      <h1>Sitios</h1>
      {places.length === 0 && (
        <p>Todavía no hay sitios. Pulsa el botón + para añadir el primero.</p>
      )}
      <ul className="place-list">
        {sortByName(places).map(({ id, name, categoryId, price, rating, visited }) => {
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
                  <span className={visited ? 'state' : 'state pending'}>
                    {visited ? 'Visitado' : 'Pendiente'}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
