import { useState } from 'react'
import { quickCategories, type Category } from '../domain/category'
import { Choices } from './Choices'

interface CategoryChoiceProps {
  categories: Category[]
  /** Category of each saved place, to show first the most used ones. */
  used: string[]
  value?: string
  /** Category that comes from the search by name. */
  suggested?: string
  onChange: (id?: string) => void
}

/** Category of a place. Only the most probable ones are at sight, until the user asks for all of them. */
export function CategoryChoice({ categories, used, value, suggested, onChange }: CategoryChoiceProps) {
  const [first, setFirst] = useState(value)
  const [all, setAll] = useState(false)
  const quick = quickCategories(categories, used, first)
  const hidden = categories.length - quick.length

  return (
    <Choices
      label="Categoría"
      look="chips"
      options={(all ? categories : quick).map(({ id, name }) => ({ value: id, label: name }))}
      value={value}
      onChange={(id) => {
        if (all && id) {
          setFirst(id)
          setAll(false)
        }
        onChange(id)
      }}
      more={!all && hidden > 0 && (
        <button type="button" className="show-all" onClick={() => { setAll(true) }}>Ver todas</button>
      )}
      hint={value !== undefined && value === suggested && 'Sugerida según el buscador.'}
    />
  )
}
