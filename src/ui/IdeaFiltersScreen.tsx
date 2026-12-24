import { countIdeas } from '../domain/describe'
import type { Idea } from '../domain/idea'
import { NO_IDEA_FILTERS, type FilteredIdeas, type IdeaFilters } from '../domain/ideaFilters'
import { sortByUse } from '../domain/tags'
import { AnyOrOne, Choices, MultiChoices } from './Choices'
import { textOptions } from './options'

const EURO_OPTIONS = [20, 50, 100].map((value) => ({ value, label: `Hasta ${String(value)} €` }))

interface IdeaFiltersScreenProps {
  ideas: Idea[]
  filters: IdeaFilters
  onChange: (filters: IdeaFilters) => void
  /** Ideas that meet the current search and filters. */
  found: FilteredIdeas
  onClose: () => void
}

/** Every filter of the ideas. They apply as soon as they are chosen. */
export function IdeaFiltersScreen({ ideas, filters, onChange, found, onClose }: IdeaFiltersScreenProps) {
  const change = (changes: Partial<IdeaFilters>) => { onChange({ ...filters, ...changes }) }
  const recipients = textOptions(sortByUse(ideas.flatMap((idea) => idea.recipients)), filters.recipients)
  const occasions = textOptions(sortByUse(ideas.flatMap((idea) => idea.occasions)), filters.occasions)
  const matching = `Ver ${countIdeas(found.matching.length)}`

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={() => { onChange(NO_IDEA_FILTERS) }}>Limpiar</button>
        <h1>Filtros</h1>
        <button type="button" onClick={onClose}>Cerrar</button>
      </header>
      <main className="stack">
        {recipients.length > 0 && (
          <MultiChoices
            label="Para quién"
            options={recipients}
            values={filters.recipients}
            onChange={(chosen) => { change({ recipients: chosen }) }}
          />
        )}
        {occasions.length > 0 && (
          <MultiChoices
            label="Ocasión"
            options={occasions}
            values={filters.occasions}
            onChange={(chosen) => { change({ occasions: chosen }) }}
          />
        )}
        <Choices
          label="Precio"
          look="chips"
          options={EURO_OPTIONS}
          value={filters.maxPrice}
          onChange={(maxPrice) => { change({ maxPrice }) }}
        />
        <AnyOrOne
          label="Estado"
          anyLabel="Todas"
          options={[{ value: false, label: 'Por comprar' }, { value: true, label: 'Compradas' }]}
          value={filters.bought}
          onChange={(bought) => { change({ bought }) }}
        />
      </main>
      <div className="bottom-bar">
        <button type="button" className="primary" onClick={onClose}>
          {found.unknown.length > 0 ? `${matching} y ${String(found.unknown.length)} sin dato` : matching}
        </button>
      </div>
    </>
  )
}
