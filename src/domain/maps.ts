import { formatCoordinates } from './coordinates'
import type { Coordinates, PlaceLocation } from './place'

const url = (path: string, parameter: string, value: string) =>
  `https://www.google.com/maps/${path}/?${new URLSearchParams({ api: '1', [parameter]: value }).toString()}`

/** Google Maps address with the route from where the user is. */
export function directionsUrl(location: Coordinates): string {
  return url('dir', 'destination', formatCoordinates(location))
}

/**
 * Google Maps address that searches a place by name, which opens its page with opening hours and
 * reviews. Coordinates are left out: together with the name, Google does not find the place.
 * Without a name, it opens the map.
 */
export function placePageUrl(name: string): string {
  return name ? url('search', 'query', name) : 'https://www.google.com/maps/@?api=1&map_action=map'
}

/**
 * Writes what is sent to share a place: its name, its zone and its link in Google Maps. The link leads to the
 * exact point, because there can be others with the same name. Without a location, it searches the name.
 */
export function describeToShare(name: string, location?: PlaceLocation): string {
  const link = location ? url('search', 'query', formatCoordinates(location)) : placePageUrl(name)
  return [name, location?.label, link].filter(Boolean).join('\n')
}
