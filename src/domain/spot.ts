import { findCategory, type Category } from './category'
import { countLocations, describeRecipients, formatEuros, PRICE_LABELS } from './describe'
import { countFilters, type FilteredPlaces, type Filters } from './filters'
import type { Idea } from './idea'
import { locationsOf, type Place } from './place'

/** What the list of places and the map show: the places, and the ideas that are sold in a shop. */
export type Spot = Place | Idea

/** What the list of places and the map have to show. */
export interface Found extends FilteredPlaces {
  ideas: Idea[]
}

/** Says whether it is an idea. */
export function isIdea(spot: Spot): spot is Idea {
  return 'bought' in spot
}

/**
 * Returns the ideas that go with the places: those with a location. The filters are about places, so the
 * ideas are hidden with any of them, except "pending", which leaves the ones still to buy.
 */
export function ideasAmongPlaces(ideas: Idea[], filters: Filters): Idea[] {
  const onlyPending = filters.visited === false
  if (countFilters(filters) > (onlyPending ? 1 : 0)) return []
  return ideas.filter(({ location, bought }) => location && !(onlyPending && bought))
}

/** What a row or a circle says about a place or an idea. */
export interface SpotSummary {
  /** Category of a place, or "Idea". */
  kind: string
  details: string[]
  state: string
  /** Whether it is visited or bought. */
  done: boolean
}

/** Summarises a place or an idea. */
export function describeSpot(spot: Spot, categories: Category[]): SpotSummary {
  if (isIdea(spot)) {
    const details = [describeRecipients(spot), spot.price === undefined ? '' : formatEuros(spot.price)]
    return {
      kind: 'Idea',
      details: details.filter(Boolean),
      state: spot.bought ? 'Comprada' : 'Por comprar',
      done: spot.bought,
    }
  }
  const { length } = locationsOf(spot)
  const details = [
    spot.price ? PRICE_LABELS[spot.price] : '',
    spot.rating ? `★ ${String(spot.rating)}` : '',
    length > 1 ? countLocations(length) : '',
  ]
  return {
    kind: findCategory(categories, spot.categoryId).name,
    details: details.filter(Boolean),
    state: spot.visited ? 'Visitado' : 'Pendiente',
    done: spot.visited,
  }
}
