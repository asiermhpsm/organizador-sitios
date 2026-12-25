import { parseSearchResults, searchUrl, type FoundPlace } from '../domain/geocoding'
import type { Coordinates } from '../domain/place'

const TIMEOUT_MS = 10_000

export type SearchProblem = 'offline' | 'unavailable'

/** Places found, or why it was not possible to look for them. */
export type SearchResult = { places: FoundPlace[] } | { problem: SearchProblem }

/**
 * Looks for places by name on the Internet. It never fails. This is the only code that sends anything
 * out of the phone: the text and, if there is a position, its zone. Of a Plus Code, only its town is sent.
 */
export async function findPlaces(text: string, position?: Coordinates, onlyTowns = false): Promise<SearchResult> {
  try {
    const response = await fetch(searchUrl(text, position, onlyTowns), { signal: AbortSignal.timeout(TIMEOUT_MS) })
    const places = response.ok ? parseSearchResults(await response.json()) : undefined
    if (places) return { places }
  } catch {
    // No connection, no answer in time, or one that cannot be read.
  }
  return { problem: navigator.onLine ? 'unavailable' : 'offline' }
}
