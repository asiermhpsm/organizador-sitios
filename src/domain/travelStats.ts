import { CONTINENT_NAMES, COUNTRIES, COUNTRY_COUNT, findCountry, type Continent, type Country } from './countries'
import { markedProvinces } from './provinces'
import { isSameCity, isTown, type City, type Mark, type Trip } from './trip'
import { tripDays } from './tripDates'

/** How much of a continent has been visited. */
export interface ContinentStats {
  name: string
  /** Countries visited, without the territories. */
  visited: number
  total: number
}

/** Where the user has been, in figures. */
export interface TravelStats {
  /** Countries of the world, without the territories. */
  countries: number
  /** Percentage of the countries of the world. */
  percentage: number
  territories: number
  /** Continents where some country or territory has been visited. */
  continentCount: number
  /** From the most to the least visited. The Antarctica, which has no countries, is only there if it was visited. */
  continents: ContinentStats[]
  cities: number
  /** Places of the trips that are not towns. */
  otherPlaces: number
  trips: number
  /** Days away, and the trips with exact dates that they come from. */
  days: number
  exactTrips: number
}

/** Returns the codes of the countries that a mark cannot change: those of the trips, and Spain if it has a province marked. */
export function fixedCountries(trips: Trip[], marks: Mark[]): Set<string> {
  return new Set([...trips.flatMap(({ countries }) => countries), ...(markedProvinces(marks).length > 0 ? ['ES'] : [])])
}

const markedCountries = (marks: Mark[], wanted: Mark['state']) =>
  marks.filter(({ id, state }) => state === wanted && findCountry(id)).map(({ id }) => id)

/** Returns the codes of the countries and territories visited, in a trip or marked by hand. */
export function visitedCountries(trips: Trip[], marks: Mark[]): Set<string> {
  return new Set([...fixedCountries(trips, marks), ...markedCountries(marks, 'visited')])
}

/** Returns the codes of the countries where the user wants to go. Once visited, they are no longer there. */
export function wantedCountries(trips: Trip[], marks: Mark[]): Set<string> {
  const visited = visitedCountries(trips, marks)
  return new Set(markedCountries(marks, 'wanted').filter((code) => !visited.has(code)))
}

/** Returns the cities and other places of the trips once each, in the same order. */
export function distinctCities(trips: Trip[]): City[] {
  const byName = new Map<string, City[]>()
  for (const city of trips.flatMap(({ cities }) => cities)) {
    const key = `${city.country} ${city.name}`
    const same = byName.get(key) ?? []
    if (!same.some((other) => isSameCity(other, city))) byName.set(key, [...same, city])
  }
  return [...byName.values()].flat()
}

/** Works out the figures of the summary. */
export function summarizeTravels(trips: Trip[], marks: Mark[]): TravelStats {
  const visited = [...visitedCountries(trips, marks)].map(findCountry).filter((country) => country !== undefined)
  const countries = visited.filter(({ counts }) => counts)
  const reached = new Set(visited.map(({ continent }) => continent))
  const days = trips.flatMap(({ dates }) => (dates && tripDays(dates)) ?? [])
  const cities = distinctCities(trips)
  const towns = cities.filter(isTown).length

  const isIn = (continent: Continent) => (country: Country) => country.continent === continent
  const continents = (Object.keys(CONTINENT_NAMES) as Continent[])
    .filter((continent) => continent !== 'AN' || reached.has('AN'))
    .map((continent) => ({
      name: CONTINENT_NAMES[continent],
      visited: countries.filter(isIn(continent)).length,
      total: COUNTRIES.filter(({ counts }) => counts).filter(isIn(continent)).length,
    }))
    .sort((a, b) => b.visited - a.visited)

  return {
    countries: countries.length,
    percentage: Math.round((countries.length / COUNTRY_COUNT) * 100),
    territories: visited.length - countries.length,
    continentCount: reached.size,
    continents,
    cities: towns,
    otherPlaces: cities.length - towns,
    trips: trips.length,
    days: days.reduce((sum, count) => sum + count, 0),
    exactTrips: days.length,
  }
}

/** What is known about the visits to a country. */
export interface CountryVisits {
  trips: Trip[]
  /** Its cities and other places. */
  cities: City[]
  /** First and last known dates, as precise as they were written. */
  first?: string
  last?: string
}

/** Returns the trips to a country, in the same order, with its cities and when they were. */
export function visitsTo(code: string, trips: Trip[]): CountryVisits {
  const visits = trips.filter(({ countries }) => countries.includes(code))
  const dates = visits.flatMap((trip) => trip.dates ?? [])
  return {
    trips: visits,
    cities: distinctCities(visits).filter(({ country }) => country === code),
    first: dates.map(({ start }) => start).sort().at(0),
    last: dates.map(({ end }) => end).sort().at(-1),
  }
}
