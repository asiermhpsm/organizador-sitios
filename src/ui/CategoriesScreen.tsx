import type { Category } from '../domain/category'
import { CategoryIcon, Icon, ICONS } from './Icon'

interface CategoriesScreenProps {
  categories: Category[]
  onBack: () => void
  onAdd: () => void
  onOpen: (id: string) => void
}

/** List of categories, to add and edit them. */
export function CategoriesScreen({ categories, onBack, onAdd, onOpen }: CategoriesScreenProps) {
  return (
    <>
      <header className="top-bar">
        <button type="button" className="back" onClick={onBack}>
          <Icon path={ICONS.back} />
          Ajustes
        </button>
        <button type="button" onClick={onAdd}>Nueva</button>
      </header>
      <main className="stack">
        <h1>Categorías</h1>
        <ul className="category-list">
          {categories.map(({ id, name, icon }) => (
            <li key={id}>
              <button type="button" onClick={() => { onOpen(id) }}>
                <CategoryIcon name={icon} />
                {name}
              </button>
            </li>
          ))}
        </ul>
      </main>
    </>
  )
}
