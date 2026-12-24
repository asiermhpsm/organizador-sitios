import type { Coordinates } from './place'
import { normalizeText } from './text'

/** What the user writes about an idea: a gift or an interesting website. An absent optional field means "no data". */
export interface IdeaData {
  name: string
  /** Who it is for. */
  recipients: string[]
  occasions: string[]
  bought: boolean
  /** Euros. */
  price?: number
  website?: string
  /** Name of the shop where it is sold. */
  shop?: string
  /** Where the shop is. */
  location?: Coordinates
  notes?: string
}

/** Saved idea. Times are milliseconds since 1970. */
export interface Idea extends IdeaData {
  id: string
  /** Ids of its photos, the main one first. Absent without photos. */
  photos?: string[]
  createdAt: number
  updatedAt: number
}

/** Returns the ideas still to buy first and, in each group, the latest ones first. */
export function sortIdeas(ideas: Idea[]): Idea[] {
  return [...ideas].sort((a, b) => Number(a.bought) - Number(b.bought) || b.createdAt - a.createdAt)
}

/** Returns the ideas that contain every written word in their name, people, occasions or shop, in the same order. */
export function searchIdeas(ideas: Idea[], query: string): Idea[] {
  const words = normalizeText(query).split(/\s/)
  return ideas.filter(({ name, recipients, occasions, shop }) => {
    const content = normalizeText([name, ...recipients, ...occasions, shop].join(' '))
    return words.every((word) => content.includes(word))
  })
}
