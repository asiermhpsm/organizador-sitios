import type { Category } from '../domain/category'
import { toDay } from '../domain/dates'
import { countIdeas, countPlaces, joinWords } from '../domain/describe'
import { availableOptions, NO_FILTERS, type Filters } from '../domain/filters'
import type { Place } from '../domain/place'
import type { Found } from '../domain/spot'
import { AnyOrOne, Choices, MultiChoices, Stars } from './Choices'
import { DIFFICULTY_OPTIONS, PRICE_OPTIONS, SETTING_OPTIONS, textOptions } from './options'

const KM_OPTIONS = [5, 10, 20].map((value) => ({ value, label: `Hasta ${String(value)} km` }))

interface FiltersScreenProps {
  /** Those that the filters choose from. */
  places: Place[]
  categories: Category[]
  filters: Filters
  onChange: (filters: Filters) => void
  /** Places and ideas that meet the current search and filters. */
  found: Found
  onClose: () => void
}

/** Every filter of the list. They apply as soon as they are chosen, and reduce what the others offer. */
export function FiltersScreen({ places, categories, filters, onChange, found, onClose }: FiltersScreenProps) {
  const change = (changes: Partial<Filters>) => { onChange({ ...filters, ...changes }) }
  const available = availableOptions(places, categories, filters, toDay(new Date()))
  const counts = [
    countPlaces(found.matching.length),
    ...(found.ideas.length > 0 ? [countIdeas(found.ideas.length)] : []),
    ...(found.unknown.length > 0 ? [`${String(found.unknown.length)} sin dato`] : []),
  ]

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={() => { onChange(NO_FILTERS) }}>Limpiar</button>
        <h1>Filtros</h1>
        <button type="button" onClick={onClose}>Cerrar</button>
      </header>
      <main className="stack">
        <MultiChoices
          label="Categoría"
          options={categories.map(({ id, name }) => ({ value: id, label: name }))}
          values={filters.categories}
          onChange={(chosen) => { change({ categories: chosen }) }}
        />
        <AnyOrOne
          label="Estado"
          options={[{ value: false, label: 'Pendientes' }, { value: true, label: 'Visitados' }]}
          value={filters.visited}
          onChange={(visited) => { change({ visited }) }}
        />
        <MultiChoices
          label="Precio"
          options={PRICE_OPTIONS}
          values={filters.prices}
          onChange={(prices) => { change({ prices }) }}
        />
        <Stars
          label="Valoración mínima"
          value={filters.minRating}
          onChange={(minRating) => { change({ minRating }) }}
        />
        <AnyOrOne
          label="Ambiente"
          options={SETTING_OPTIONS}
          value={filters.setting}
          onChange={(setting) => { change({ setting }) }}
        />
        <AnyOrOne
          label="Reserva"
          options={[{ value: true, label: 'Con reserva' }, { value: false, label: 'Sin reserva' }]}
          value={filters.needsBooking}
          onChange={(needsBooking) => { change({ needsBooking }) }}
        />
        <Choices
          label="Fechas"
          look="chips"
          options={[{ value: true as const, label: 'Disponible ahora' }]}
          value={filters.availableNow}
          onChange={(availableNow) => { change({ availableNow }) }}
        />
        {available.cuisines.length > 0 && (
          <MultiChoices
            label="Tipo de cocina"
            options={textOptions(available.cuisines)}
            values={filters.cuisines}
            onChange={(chosen) => { change({ cuisines: chosen }) }}
          />
        )}
        {available.routeKm && (
          <Choices
            label="Distancia de la ruta"
            look="chips"
            options={KM_OPTIONS}
            value={filters.maxRouteKm}
            onChange={(maxRouteKm) => { change({ maxRouteKm }) }}
          />
        )}
        {available.routeDifficulties.length > 0 && (
          <MultiChoices
            label="Dificultad de la ruta"
            options={DIFFICULTY_OPTIONS.filter(({ value }) => available.routeDifficulties.includes(value))}
            values={filters.routeDifficulties}
            onChange={(routeDifficulties) => { change({ routeDifficulties }) }}
          />
        )}
        {available.tags.length > 0 && (
          <MultiChoices
            label="Etiquetas"
            options={textOptions(available.tags)}
            values={filters.tags}
            onChange={(chosen) => { change({ tags: chosen }) }}
          />
        )}
      </main>
      <div className="bottom-bar">
        <button type="button" className="primary" onClick={onClose}>
          {`Ver ${joinWords(counts)}`}
        </button>
      </div>
    </>
  )
}
