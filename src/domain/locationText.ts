import { formatCoordinates, parseCoordinates, roundCoordinates } from './coordinates'
import type { Coordinates, PlaceLocation } from './place'
import { isComplete, parsePlusCode, type PlusCode } from './plusCode'

/** What the user has written to say where a place is. `wrong`: numbers that are not coordinates. */
export type LocationText =
  | { kind: 'code'; code: PlusCode; /** Whether it says everything that is needed to read it. */ certain: boolean }
  | { kind: 'coordinates'; location: Coordinates }
  | { kind: 'name'; name: string }
  | { kind: 'wrong' }

/** Only digits and signs, with something that separates them. A name such as "1906" has nothing that separates. */
const LOOKS_LIKE_COORDINATES = /^[\d\s.,+()°-]*\d[\s]*[.,][\d\s.,+()°-]*$/

/** Tells apart a Plus Code, some coordinates and the name or address of a place. */
export function readLocationText(text: string): LocationText {
  const code = parsePlusCode(text)
  if (code) return { kind: 'code', code, certain: code.town.trim() !== '' || isComplete(code.code) }
  const location = parseCoordinates(text)
  if (location) return { kind: 'coordinates', location }
  return LOOKS_LIKE_COORDINATES.test(text.trim()) ? { kind: 'wrong' } : { kind: 'name', name: text.trim() }
}

/** Prepares a location to be saved, without what is empty. */
export function cleanLocation({ label = '', ...point }: PlaceLocation): PlaceLocation {
  const name = label.trim()
  return { ...roundCoordinates(point), ...(name && { label: name }) }
}

/** Says whether two locations are the same point. */
export function isSamePoint(a: Coordinates, b: Coordinates): boolean {
  return formatCoordinates(a) === formatCoordinates(b)
}
