import { countryFlag, countryName } from './countries'
import { joinWords } from './describe'
import type { Coordinates, Rating } from './place'
import { normalizeText } from './text'
import type { TripDates } from './tripDates'

/**
 * City of a trip, or another place that is not a town, such as a waterfall. It is copied from the list of cities, so
 * that an update of the list never changes a trip.
 */
export interface City {
  name: string
  /** Absent in a city or a town. Another place counts apart. */
  kind?: 'place'
  /** Code of its country. */
  country: string
  location: Coordinates
  /** Code of its province in ISO 3166-2, such as `ES-M`, if it is known to be in Spain. */
  province?: string
}

/** What the user writes about a trip already made. An absent optional field means "no data". */
export interface TripData {
  /** Codes of the countries, at least one. Those of the cities are always among them. */
  countries: string[]
  cities: City[]
  name?: string
  dates?: TripDates
  rating?: Rating
  notes?: string
}

/** Saved trip. Times are milliseconds since 1970. */
export interface Trip extends TripData {
  id: string
  /** Ids of the places of the app that were visited. Absent without places. */
  placeIds?: string[]
  /** Id of its cover photo. Absent without it. */
  photos?: string[]
  createdAt: number
  updatedAt: number
}

/** Country, or province of Spain, marked by hand. */
export interface Mark {
  /** Code of the country or the province. */
  id: string
  /** Only a country can be `wanted`. */
  state: 'visited' | 'wanted'
  updatedAt: number
}

/** Says whether two cities are the same one. Those of the same name in a country are told apart by their position. */
export function isSameCity(a: City, b: City): boolean {
  return a.country === b.country && a.name === b.name
    && a.location.lat === b.location.lat && a.location.lng === b.location.lng
}

/** Writes the countries of a trip, for example "Italia y Francia". */
export function describeCountries({ countries }: TripData): string {
  return joinWords(countries.map(countryName))
}

/** Writes the flags of the countries of a trip, one after another. */
export function tripFlags({ countries }: TripData): string {
  return countries.map(countryFlag).join('')
}

/** Says whether it is a city or a town, and not another place. */
export function isTown({ kind }: City): boolean {
  return kind === undefined
}

/** Writes some cities, for example "Roma y Florencia". */
export function describeCities({ cities }: Pick<TripData, 'cities'>): string {
  return joinWords(cities.map(({ name }) => name))
}

/**
 * Returns the name of a trip or, without it, its cities and other places, or its countries. Of three or more, only the
 * first is written.
 */
export function tripTitle(trip: TripData): string {
  const { name, cities } = trip
  if (name) return name
  if (cities.length > 2) {
    const others = cities.slice(1)
    return joinWords([cities[0].name, `${String(others.length)} ${others.every(isTown) ? 'ciudades' : 'lugares'} más`])
  }
  return cities.length > 0 ? describeCities(trip) : describeCountries(trip)
}

/**
 * Returns the trips from the latest to the oldest, and at the end those without a date. In each year, those
 * that only have the year go last, and in each month those that only have the month.
 */
export function sortTrips(trips: Trip[]): Trip[] {
  return [...trips].sort((a, b) => {
    const [first, second] = [a.dates?.start ?? '', b.dates?.start ?? '']
    return first === second ? b.createdAt - a.createdAt : first < second ? 1 : -1
  })
}

/** Returns the trips that contain every written word in their name, cities or countries, in the same order. */
export function searchTrips(trips: Trip[], query: string): Trip[] {
  const words = normalizeText(query).split(/\s/)
  return trips.filter(({ name, cities, countries }) => {
    const content = normalizeText([name, ...cities.map((city) => city.name), ...countries.map(countryName)].join(' '))
    return words.every((word) => content.includes(word))
  })
}

/** Separates the sorted trips by the year in which they started. Those without a date have no year. */
export function groupByYear(trips: Trip[]): { year?: string; trips: Trip[] }[] {
  const groups: { year?: string; trips: Trip[] }[] = []
  for (const trip of trips) {
    const year = trip.dates?.start.slice(0, 4)
    const last = groups.at(-1)
    if (last && last.year === year) last.trips.push(trip)
    else groups.push({ year, trips: [trip] })
  }
  return groups
}
