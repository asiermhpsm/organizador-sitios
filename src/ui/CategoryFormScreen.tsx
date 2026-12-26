import { useId, useState } from 'react'
import { addCategory, deleteCategory, updateCategory } from '../data/categories'
import { findCategory, findCategoryByName, OTHER_CATEGORY_ID, type Category } from '../domain/category'
import type { Library } from '../domain/library'
import { useUnsaved } from '../platform/backGesture'
import { CATEGORY_ICONS, CategoryIcon } from './Icon'
import { TextField } from './TextField'
import { useAction } from './useAction'

interface CategoryFormScreenProps {
  /** Category to edit; without it, a new one is added. */
  category?: Category
  library: Pick<Library, 'places' | 'categories'>
  onClose: () => void
  onDeleted: (id: string) => void
}

/** Screen to add or edit a category. */
export function CategoryFormScreen(props: CategoryFormScreenProps) {
  const { category, library: { places, categories }, onClose, onDeleted } = props
  const [name, setName] = useState(category?.name ?? '')
  const [icon, setIcon] = useState(category?.icon ?? 'other')
  const { run, working, failure } = useAction()
  const iconsId = useId()
  useUnsaved(name !== (category?.name ?? '') || icon !== (category?.icon ?? 'other'))

  const sameName = findCategoryByName(categories, name)
  const repeated = sameName !== undefined && sameName.id !== category?.id

  const save = () => run(async () => {
    const data = { name: name.trim(), icon }
    await (category ? updateCategory(category.id, data) : addCategory(data))
    onClose()
  }, 'No se ha podido guardar. Inténtalo de nuevo.')

  const remove = async ({ id, name }: Category) => {
    const affected = places.filter(({ categoryId }) => categoryId === id).length
    const other = findCategory(categories, OTHER_CATEGORY_ID).name
    const effect = affected === 0
      ? 'No la usa ningún sitio.'
      : `${affected === 1 ? 'Su sitio pasará' : `Sus ${String(affected)} sitios pasarán`} a «${other}».`
    if (!window.confirm(`¿Borrar «${name}»? ${effect}`)) return
    await run(async () => {
      await deleteCategory(id)
      onDeleted(id)
    }, 'No se ha podido borrar. Inténtalo de nuevo.')
  }

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={onClose}>Cancelar</button>
        <h1>{category ? 'Editar categoría' : 'Nueva categoría'}</h1>
        <button type="button" disabled={!name.trim() || repeated || working} onClick={() => { void save() }}>
          Guardar
        </button>
      </header>
      <main className="stack">
        {failure && <p role="alert" className="error">{failure}</p>}
        <TextField
          label="Nombre"
          value={name}
          error={repeated ? 'Ya hay una categoría con este nombre.' : undefined}
          onChange={setName}
        />
        <section className="field" role="group" aria-labelledby={iconsId}>
          <h2 id={iconsId}>Dibujo</h2>
          <div className="icon-grid">
            {Object.entries(CATEGORY_ICONS).map(([id, { label }]) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-pressed={id === icon}
                onClick={() => { setIcon(id) }}
              >
                <CategoryIcon name={id} />
              </button>
            ))}
          </div>
        </section>
        {category && category.id !== OTHER_CATEGORY_ID && (
          <button
            type="button"
            className="secondary delete"
            disabled={working}
            onClick={() => { void remove(category) }}
          >
            Borrar categoría
          </button>
        )}
        {category?.id === OTHER_CATEGORY_ID && (
          <p className="hint">Aquí van los sitios sin categoría, por eso no se puede borrar.</p>
        )}
      </main>
    </>
  )
}
