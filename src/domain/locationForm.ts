import { formatCoordinates, parseCoordinates } from './coordinates'
import { locationsOf, type PlaceData, type PlaceLocation } from './place'
import { parsePlusCode } from './plusCode'

/**
 * Locations of a place in its form. Only one is written at a time: the others are closed, and are always right.
 */
export interface LocationsForm {
  /** The one being written. */
  coordinates: string
  label: string
  /** The others, in their order. */
  closed: PlaceLocation[]
  /** Position among them of the one being written. Absent when all of them are closed. */
  openAt?: number
}

export const WRONG_COORDINATES = 'No reconozco estas coordenadas. Ejemplo: 40.41, -3.70'
export const UNREAD_CODE = 'Este Plus Code no se ha podido leer. Escribe detrás su ciudad. Ejemplo: C875+G4 Madrid'
export const REPEATED_LOCATION = 'Esta ubicación ya está añadida.'

/** A place without locations, ready to write the first one. */
export const NO_LOCATIONS: LocationsForm = { coordinates: '', label: '', closed: [], openAt: 0 }

const open = ({ label = '', ...location }: PlaceLocation, closed: PlaceLocation[], openAt: number): LocationsForm => (
  { coordinates: formatCoordinates(location), label, closed, openAt }
)

const allClosed = (closed: PlaceLocation[]): LocationsForm => (
  { coordinates: '', label: '', closed, openAt: undefined }
)

/** Explains why a text is not a location. */
export function explainLocation(text: string): string {
  return parsePlusCode(text) ? UNREAD_CODE : WRONG_COORDINATES
}

/** Fills the form with the locations of a place. If there are several, all of them are closed. */
export function toLocationsForm(place: PlaceData): LocationsForm {
  const locations = locationsOf(place)
  if (locations.length > 1) return allClosed(locations)
  return locations.length === 1 ? open(locations[0], [], 0) : NO_LOCATIONS
}

/** Reads all the locations, or explains why the one being written is wrong. An empty one is left out. */
export function parseLocations({ coordinates, label, closed, openAt }: LocationsForm): (
  { locations: PlaceLocation[] } | { error: string }
) {
  if (openAt === undefined || !coordinates.trim()) return { locations: closed }
  const location = parseCoordinates(coordinates)
  if (!location) return { error: explainLocation(coordinates) }
  const written = formatCoordinates(location)
  if (closed.some((other) => formatCoordinates(other) === written)) return { error: REPEATED_LOCATION }
  const name = label.trim()
  return { locations: closed.toSpliced(openAt, 0, { ...location, ...(name && { label: name }) }) }
}

/** Closes the location being written and starts another one, or explains why it cannot be closed. */
export function addLocation(form: LocationsForm): LocationsForm | { error: string } {
  const result = parseLocations(form)
  if ('error' in result) return result
  return { ...NO_LOCATIONS, closed: result.locations, openAt: result.locations.length }
}

/** Closes the location being written and opens one of the others, or explains why it cannot be closed. */
export function openLocation(form: LocationsForm, chosen: PlaceLocation): LocationsForm | { error: string } {
  const result = parseLocations(form)
  if ('error' in result) return result
  const openAt = result.locations.indexOf(chosen)
  return open(chosen, result.locations.toSpliced(openAt, 1), openAt)
}

/** Removes a closed location. The last one that is left is opened. */
export function removeLocation(form: LocationsForm, removed: PlaceLocation): LocationsForm {
  const at = form.closed.indexOf(removed)
  const closed = form.closed.toSpliced(at, 1)
  const { openAt } = form
  if (openAt === undefined) return closeOrOpenLast(closed)
  return { ...form, closed, openAt: at < openAt ? openAt - 1 : openAt }
}

/** Removes the location being written. */
export function removeOpenLocation({ closed }: LocationsForm): LocationsForm {
  return closeOrOpenLast(closed)
}

function closeOrOpenLast(closed: PlaceLocation[]): LocationsForm {
  if (closed.length > 1) return allClosed(closed)
  return closed.length === 1 ? open(closed[0], [], 0) : NO_LOCATIONS
}
