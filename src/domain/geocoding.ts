import type { Coordinates } from './place'

const SERVICE = 'https://photon.komoot.io/api/'
const MAX_RESULTS = 10

/** Place found by its name in OpenStreetMap. */
export interface FoundPlace {
  name: string
  /** What tells it apart from others with the same name. It can be empty. */
  address: string
  location: Coordinates
  /** Code of its country, if the service knows it. */
  country?: string
  /** Whether it is a city, a town or a village. */
  isTown?: true
  /** What it is in OpenStreetMap, for example "amenity cafe". */
  tag?: string
}

/** Keeps one decimal, about 10 km, so that the service never knows where the user is. */
const toZone = (degrees: number) => String(Math.round(degrees * 10) / 10)

/**
 * Address that looks for a text. With a position, places in that zone go first.
 * @param onlyTowns Leaves out streets, shops and everything else that is not a town.
 */
export function searchUrl(text: string, position?: Coordinates, onlyTowns = false): string {
  const query = new URLSearchParams({
    q: text.trim(),
    limit: String(MAX_RESULTS),
    // Names in the language of each place: the service has no Spanish.
    lang: 'default',
  })
  if (position) {
    query.set('lat', toZone(position.lat))
    query.set('lon', toZone(position.lng))
  }
  if (onlyTowns) query.set('osm_tag', 'place')
  return `${SERVICE}?${query.toString()}`
}

/** Reads a field of something that may not even be an object. */
const read = (value: unknown, field: string): unknown =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[field] : undefined

function readLocation(feature: unknown): Coordinates | undefined {
  const pair = read(read(feature, 'geometry'), 'coordinates')
  if (!Array.isArray(pair)) return undefined
  const [lng, lat] = pair as unknown[]
  return typeof lat === 'number' && typeof lng === 'number' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? { lat, lng }
    : undefined
}

/** The service gives the type `city` to everything from a city to a village. A smaller one only has its own tag. */
const isTown = (type: string, tag: string) => type === 'city'
  || ['place city', 'place town', 'place village', 'place hamlet'].includes(tag)

function readPlace(feature: unknown): FoundPlace[] {
  const text = (field: string) => {
    const value = read(read(feature, 'properties'), field)
    return typeof value === 'string' ? value.trim() : ''
  }
  const street = [text('street'), text('housenumber')].filter(Boolean).join(' ')
  // Buildings have an address but no name.
  const name = text('name') || street
  const location = readLocation(feature)
  if (!name || !location) return []
  const address = [street, text('city') || text('state'), text('country')].filter((part) => part && part !== name)
  const country = text('countrycode').toUpperCase()
  const tag = `${text('osm_key')} ${text('osm_value')}`.trim()
  return [{
    name,
    address: address.join(', '),
    location,
    ...(country && { country }),
    ...(isTown(text('type'), tag) && { isTown: true }),
    ...(tag && { tag }),
  }]
}

/** Reads the answer of the service, without the places that are wrong. Undefined if it is not an answer. */
export function parseSearchResults(answer: unknown): FoundPlace[] | undefined {
  const features = read(answer, 'features')
  return Array.isArray(features) ? features.flatMap(readPlace) : undefined
}
