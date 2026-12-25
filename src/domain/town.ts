import { countryName, COUNTRIES } from './countries'
import type { ListedCity } from './cities'
import { distanceBetween } from './distance'
import type { FoundPlace } from './geocoding'
import type { Coordinates } from './place'
import { toKey } from './text'

/** Town as Google Maps writes it after a Plus Code, for example "Springfield, Illinois, Estados Unidos". */
export interface WrittenTown {
  name: string
  region?: string
  /** Code of its country. */
  country?: string
}

/** Town that can be the written one. */
export interface Town {
  /** Its name with what tells it apart, for example "Madrid, España". */
  label: string
  location: Coordinates
}

/** Beyond this distance, how near the user is says nothing about which town is the written one. */
const FAR_METRES = 1_000_000

/**
 * Names of the countries, ready to compare, with the way in which Google shortens one of them. Without the island of
 * Granada: after the name of a town, it is much more often the province of Spain.
 */
const COUNTRY_CODES = new Map([
  ...COUNTRIES.filter(({ code }) => code !== 'GD').map(({ name, code }) => [toKey(name), code] as const), ['ee uu', 'US'],
])

const findCode = (name: string) => COUNTRY_CODES.get(toKey(name))

/** Returns the ways of reading what is written after a code, from the most to the least literal. Empty if there is nothing. */
export function readTown(text: string): WrittenTown[] {
  const parts = text.split(',').map((part) => part.trim()).filter(Boolean)
  if (parts.length === 0) return []
  if (parts.length > 1) {
    const country = findCode(parts[parts.length - 1])
    const region = parts.slice(1, country ? -1 : undefined).at(-1)
    return [{ name: parts[0], ...(region && { region }), ...(country && { country }) }]
  }
  // "Madrid España". It goes after "Ciudad de México", which is only the name of the city.
  const words = parts[0].split(/\s+/)
  const cut = words.findIndex((_word, i) => i > 0 && findCode(words.slice(i).join(' ')))
  if (cut < 0) return [{ name: parts[0] }]
  return [{ name: parts[0] }, { name: words.slice(0, cut).join(' '), country: findCode(words.slice(cut).join(' ')) }]
}

/** Returns the code of the country that is written after a complete Plus Code, if any. It can go alone. */
export function readCountry(text: string): string | undefined {
  return readTown(text).at(-1)?.country ?? findCode(text)
}

/** Writes a town to look for it on the Internet. */
export function describeTown({ name, region, country }: WrittenTown): string {
  return [name, region, country && countryName(country)].filter(Boolean).join(', ')
}

/** Puts first the town that is probably the written one: the nearest to the user, unless all of them are far and abroad. */
function sortTowns(towns: Town[], { country }: WrittenTown, near?: Coordinates): Town[] {
  if (!near) return towns
  const sorted = towns
    .map((town) => ({ town, metres: distanceBetween(near, town.location) }))
    .sort((a, b) => a.metres - b.metres)
  return country && sorted[0]?.metres > FAR_METRES ? towns : sorted.map(({ town }) => town)
}

/**
 * Returns the cities of the list that can be the written one, the most probable first.
 * @param near Where the user is, if known. Otherwise, the most populated goes first.
 */
export function townsInList(cities: ListedCity[], town: WrittenTown, near?: Coordinates): Town[] {
  const key = toKey(town.name)
  const found = cities.filter(({ city, keys }) => keys.includes(key) && (!town.country || city.country === town.country))
  const inRegion = found.filter(({ region = '' }) => town.region && toKey(region) === toKey(town.region))
  const towns = (inRegion.length > 0 ? inRegion : found).map(({ city: { name, country, location }, region }) => (
    { label: [name, region, countryName(country)].filter(Boolean).join(', '), location }
  ))
  return sortTowns(towns, town, near)
}

/** Returns the towns found on the Internet that can be the written one, the most probable first. */
export function townsFound(places: FoundPlace[], town: WrittenTown, near?: Coordinates): Town[] {
  const inCountry = places.filter(({ country }) => !town.country || country === town.country)
  const exact = inCountry.filter(({ name }) => toKey(name) === toKey(town.name))
  const towns = (exact.length > 0 ? exact : inCountry).map(({ name, address, location }) => (
    { label: [name, address].filter(Boolean).join(', '), location }
  ))
  return sortTowns(towns, town, near)
}
