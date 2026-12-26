import type { ReactNode } from 'react'
import { describeRecipients, formatEuros } from '../domain/describe'
import { distanceBetween, formatDistance } from '../domain/distance'
import { countFilters } from '../domain/filters'
import { sortIdeas, type Idea } from '../domain/idea'
import type { FilteredIdeas, IdeaFilters } from '../domain/ideaFilters'
import type { Coordinates } from '../domain/place'
import { Icon, ICONS } from './Icon'
import { Thumbnail } from './Thumbnail'
import { useScrollMemory } from './useScrollMemory'

interface IdeaRowsProps {
  ideas: Idea[]
  position?: Coordinates
  onOpen: (idea: Idea) => void
  /** Says which ones are bought, for when they are not apart. */
  showBought?: boolean
}

function IdeaRows({ ideas, position, onOpen, showBought }: IdeaRowsProps) {
  return (
    <ul>
      {ideas.map((idea) => {
        const { id, name, occasions, price, location, bought } = idea
        const summary = [describeRecipients(idea), occasions.join(', '), showBought && bought && 'Comprada']
          .filter(Boolean).join(' · ')
        return (
          <li key={id}>
            <button type="button" onClick={() => { onOpen(idea) }}>
              <span className="row">
                <span className="row-text">
                  <strong>{name}</strong>
                  {summary && <span>{summary}</span>}
                </span>
                <span className="row-side">
                  {price !== undefined && <span>{formatEuros(price)}</span>}
                  {position && location && (
                    <span className="state">{formatDistance(distanceBetween(position, location))}</span>
                  )}
                </span>
                <Thumbnail photos={idea.photos} />
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

interface IdeasScreenProps {
  /** What goes under the title, if there is anything to say. */
  notice?: ReactNode
  /** Whether there is any idea saved. */
  empty: boolean
  /** Ideas that meet the search and the filters. */
  found: FilteredIdeas
  /** Where the user is, if known. */
  position?: Coordinates
  query: string
  onQueryChange: (query: string) => void
  filters: IdeaFilters
  onOpenFilters: () => void
  onOpen: (idea: Idea) => void
}

/** Gifts and websites to remember: first the ones still to buy, and the latest ones before. */
export function IdeasScreen(props: IdeasScreenProps) {
  const { notice, empty, found, position, query, onQueryChange, filters, onOpenFilters, onOpen } = props
  const pending = sortIdeas(found.matching.filter(({ bought }) => !bought))
  const bought = sortIdeas(found.matching.filter((idea) => idea.bought))
  const chosenFilters = countFilters(filters)
  const list = useScrollMemory<HTMLDivElement>('ideas', JSON.stringify([query, filters]))

  return (
    <main className="list-screen">
      <div className="list-header">
        <h1>Ideas</h1>
        {!empty && (
          <button type="button" className="filters-button" onClick={onOpenFilters}>
            <Icon path={ICONS.filters} />
            {chosenFilters > 0 ? `Filtros (${String(chosenFilters)})` : 'Filtros'}
          </button>
        )}
      </div>
      {notice}
      {empty ? (
        <p className="empty">Todavía no hay ideas. Pulsa el botón + para apuntar un regalo o una web.</p>
      ) : (
        <>
          <div className="search">
            <Icon path={ICONS.search} />
            <input
              type="search"
              aria-label="Buscar en tus ideas"
              placeholder="Buscar en tus ideas"
              autoComplete="off"
              enterKeyHint="search"
              value={query}
              onChange={(event) => { onQueryChange(event.target.value) }}
              // Hides the keyboard, because the list is already filtered.
              onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
            />
          </div>
          {found.matching.length + found.unknown.length === 0 && (
            <p className="empty">
              {chosenFilters > 0
                ? 'Ninguna idea coincide. Prueba a quitar algún filtro.'
                : 'Ninguna idea coincide con la búsqueda.'}
            </p>
          )}
        </>
      )}
      <div className="place-list" ref={list}>
        <IdeaRows ideas={pending} position={position} onOpen={onOpen} />
        {bought.length > 0 && (
          <>
            <h2>Compradas</h2>
            <IdeaRows ideas={bought} position={position} onOpen={onOpen} />
          </>
        )}
        {found.unknown.length > 0 && (
          <>
            <h2>{chosenFilters > 1 ? 'Sin dato para estos filtros' : 'Sin dato para este filtro'}</h2>
            <IdeaRows ideas={sortIdeas(found.unknown)} position={position} onOpen={onOpen} showBought />
          </>
        )}
      </div>
    </main>
  )
}
