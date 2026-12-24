import { COUNTRIES, countryName, type Country } from './countries'
import { normalizeText } from './text'
import type { City } from './trip'

const MAX_RESULTS = 20

/** City of the list that is inside the app, with what is needed to search it. */
export interface ListedCity {
  city: City
  /** Where it is inside its country, if there is another one with its name. */
  region?: string
  /** Its names in Spanish and in the languages of its country, ready to compare. */
  keys: string[]
}

/** Something that can be added to a trip. */
export type Destination = { country: Country } | { city: City; region?: string }

/** Leaves only letters, digits and single spaces, to compare names such as "Saint-Tropez". */
const toKey = (name: string) => normalizeText(name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Reads the list of cities that `scripts/geography.py` writes, from the most to the least populated. */
export function parseCities(text: string): ListedCity[] {
  return text.split('\n').map((line) => {
    const [country, name, others, lat, lng, province, region] = line.split('\t')
    return {
      city: {
        name, country, location: { lat: Number(lat), lng: Number(lng) }, ...(province && { province: `ES-${province}` }),
      },
      ...(region && { region }),
      keys: [name, ...others.split('|')].filter(Boolean).map(toKey),
    }
  })
}

/** Says how well some names match: 0 is the best. Undefined if they do not. */
function rank(keys: string[], query: string, words: string[]): number | undefined {
  if (keys.includes(query)) return 0
  if (keys.some((key) => key.startsWith(query))) return 1
  return keys.some((key) => words.every((word) => ` ${key}`.includes(` ${word}`))) ? 2 : undefined
}

const COUNTRY_KEYS = COUNTRIES.map((country) => ({ country, keys: [toKey(country.name)] }))

/**
 * Looks for countries and cities by the beginning of their words. First those with exactly that name, and then
 * those that start with it. Among them, the countries and the most populated cities go first.
 * @param countries The countries to look for. None to find only cities.
 */
export function searchDestinations(cities: ListedCity[], text: string, countries = COUNTRY_KEYS): Destination[] {
  const query = toKey(text)
  if (!query) return []
  const words = query.split(' ')
  const found: Destination[][] = [[], [], []]
  for (const { country, keys } of countries) {
    const place = rank(keys, query, words)
    if (place !== undefined) found[place].push({ country })
  }
  for (const { city, region, keys } of cities) {
    const place = rank(keys, query, words)
    if (place !== undefined) found[place].push({ city, region })
  }
  return found.flat().slice(0, MAX_RESULTS)
}

/** Writes what a result is, for example "Ciudad · Illinois, Estados Unidos". */
export function describeDestination(destination: Destination): string {
  if ('country' in destination) return destination.country.counts ? 'País' : 'Territorio'
  const { city, region } = destination
  return `Ciudad · ${[region, countryName(city.country)].filter(Boolean).join(', ')}`
}
