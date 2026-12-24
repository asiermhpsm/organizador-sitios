import { countryName, findCountry } from './countries'
import { countCountries, countTerritories, joinWords } from './describe'
import { visitedCountries } from './travelStats'
import type { Mark, Trip } from './trip'

/** With more countries than these without a date, they are only counted. */
const MAX_UNDATED_NAMES = 3

/** When each country was visited for the first time. */
export interface TravelYears {
  /** Years of the first and the last trip. */
  first: number
  last: number
  /** Year of the first visit to each country, by its code. */
  visits: Map<string, number>
  /** Codes of the countries without any date. */
  undated: string[]
}

/** Works out in what year each country was visited. Undefined if no trip has a date. */
export function travelYears(trips: Trip[], marks: Mark[]): TravelYears | undefined {
  const visits = new Map<string, number>()
  const years: number[] = []
  for (const { countries, dates } of trips) {
    if (!dates) continue
    const year = Number(dates.start.slice(0, 4))
    years.push(year)
    for (const code of countries) visits.set(code, Math.min(year, visits.get(code) ?? year))
  }
  if (years.length === 0) return undefined
  years.sort((a, b) => a - b)
  return {
    first: years[0],
    last: years[years.length - 1],
    visits,
    undated: [...visitedCountries(trips, marks)].filter((code) => !visits.has(code)),
  }
}

/** Returns the codes of the countries that were new in a year, and those already visited before. */
export function countriesUntil({ visits }: TravelYears, year: number): { added: string[]; before: string[] } {
  const codesWhen = (isWanted: (visit: number) => boolean) =>
    [...visits].filter(([, visit]) => isWanted(visit)).map(([code]) => code)
  return { added: codesWhen((visit) => visit === year), before: codesWhen((visit) => visit < year) }
}

/** Counts the countries and, apart, the territories: "6 países y 1 territorio". */
export function countCodes(codes: string[]): string {
  const territories = codes.filter((code) => !findCountry(code)?.counts).length
  const countries = countCountries(codes.length - territories)
  return territories > 0 ? joinWords([countries, countTerritories(territories)]) : countries
}

/** Explains which countries are not on the map by years. Empty if all of them are. */
export function describeUndated(codes: string[]): string {
  if (codes.length === 0) return ''
  if (codes.length === 1) return `${countryName(codes[0])} no sale porque no tiene fecha.`
  const names = codes.length > MAX_UNDATED_NAMES ? countCodes(codes) : joinWords(codes.map(countryName))
  return `${names} no salen porque no tienen fecha.`
}
