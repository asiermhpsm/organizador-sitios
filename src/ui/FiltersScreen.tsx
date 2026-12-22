import type { Category } from '../domain/category'
import { countPlaces } from '../domain/describe'
import { knownCuisines, NO_FILTERS, type FilteredPlaces, type Filters } from '../domain/filters'
import type { Place } from '../domain/place'
import { knownTags } from '../domain/tags'
import { Choices, MultiChoices, Stars } from './Choices'
import { DIFFICULTY_OPTIONS, PRICE_OPTIONS, SETTING_OPTIONS } from './options'

const KM_OPTIONS = [5, 10, 20].map((value) => ({ value, label: `Hasta ${String(value)} km` }))

interface AnyOrOneProps<T> {
  label: string
  options: { value: T; label: string }[]
  value: T | undefined
  onChange: (value: T | undefined) => void
}

/** One option or all of them. */
function AnyOrOne<T extends string | boolean>({ label, options, value, onChange }: AnyOrOneProps<T>) {
  return (
    <Choices<T | 'any'>
      label={label}
      look="segments"
      options={[{ value: 'any', label: 'Todos' }, ...options]}
      value={value ?? 'any'}
      onChange={(chosen) => { onChange(chosen === 'any' ? undefined : chosen) }}
    />
  )
}

/** Options for free text: those in use, and the chosen ones even if no place has them any more. */
const textOptions = (inUse: string[], chosen: string[]) =>
  [...new Set([...inUse, ...chosen])].map((value) => ({ value, label: value }))

interface FiltersScreenProps {
  places: Place[]
  categories: Category[]
  filters: Filters
  onChange: (filters: Filters) => void
  /** Places that meet the current search and filters. */
  found: FilteredPlaces
  onClose: () => void
}

/** Every filter of the list. They apply as soon as they are chosen. */
export function FiltersScreen({ places, categories, filters, onChange, found, onClose }: FiltersScreenProps) {
  const change = (changes: Partial<Filters>) => { onChange({ ...filters, ...changes }) }
  const cuisines = textOptions(knownCuisines(places), filters.cuisines)
  const tags = textOptions(knownTags(places), filters.tags)
  const showRoutes = filters.routeDifficulties.length > 0 || filters.maxRouteKm !== undefined
    || places.some(({ routeKm, routeDifficulty }) => routeKm !== undefined || routeDifficulty !== undefined)
  const matching = `Ver ${countPlaces(found.matching.length)}`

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
        {cuisines.length > 0 && (
          <MultiChoices
            label="Tipo de cocina"
            options={cuisines}
            values={filters.cuisines}
            onChange={(chosen) => { change({ cuisines: chosen }) }}
          />
        )}
        {showRoutes && (
          <>
            <Choices
              label="Distancia de la ruta"
              look="chips"
              options={KM_OPTIONS}
              value={filters.maxRouteKm}
              onChange={(maxRouteKm) => { change({ maxRouteKm }) }}
            />
            <MultiChoices
              label="Dificultad de la ruta"
              options={DIFFICULTY_OPTIONS}
              values={filters.routeDifficulties}
              onChange={(routeDifficulties) => { change({ routeDifficulties }) }}
            />
          </>
        )}
        {tags.length > 0 && (
          <MultiChoices
            label="Etiquetas"
            options={tags}
            values={filters.tags}
            onChange={(chosen) => { change({ tags: chosen }) }}
          />
        )}
      </main>
      <div className="bottom-bar">
        <button type="button" className="primary" onClick={onClose}>
          {found.unknown.length > 0 ? `${matching} y ${String(found.unknown.length)} sin dato` : matching}
        </button>
      </div>
    </>
  )
}
