import { check, equals } from './filters'
import type { Idea } from './idea'

/** What the user wants to see. An empty list or an absent field does not filter. */
export interface IdeaFilters {
  recipients: string[]
  occasions: string[]
  /** Euros. */
  maxPrice?: number
  bought?: boolean
}

export const NO_IDEA_FILTERS: IdeaFilters = { recipients: [], occasions: [] }

/** Result of filtering, in the original order. */
export interface FilteredIdeas {
  /** Ideas that meet every filter. */
  matching: Idea[]
  /** Ideas that fail none, but lack the data to know whether they meet some. */
  unknown: Idea[]
}

const ifAny = (values: string[]) => (values.length > 0 ? values : undefined)
const shareAny = (chosen: string[], values: string[]) => values.some((value) => chosen.includes(value))

/** Separates the ideas that meet the filters from those without enough data. */
export function filterIdeas(ideas: Idea[], filters: IdeaFilters): FilteredIdeas {
  const result: FilteredIdeas = { matching: [], unknown: [] }

  for (const idea of ideas) {
    const checks = [
      check(filters.recipients, ifAny(idea.recipients), shareAny),
      check(filters.occasions, ifAny(idea.occasions), shareAny),
      check(filters.maxPrice, idea.price, (max, price) => price <= max),
      check(filters.bought, idea.bought, equals),
    ]
    if (checks.includes(false)) continue
    result[checks.includes(undefined) ? 'unknown' : 'matching'].push(idea)
  }
  return result
}
