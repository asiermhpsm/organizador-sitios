import { countryName } from './countries'
import { joinWords } from './describe'
import { distanceBetween, formatDistance } from './distance'
import { distinctCities } from './travelStats'
import { isTown, tripTitle, type City, type Trip } from './trip'
import { describeMonth } from './tripDates'

/** Something curious about all the trips, ready to show. */
export interface Fact {
  label: string
  value: string
}

/** Returns the elements with the highest score, which can be several, and that score. */
function best<T>(items: T[], scoreOf: (item: T) => number): { items: T[]; score: number } {
  const scores = items.map(scoreOf)
  const score = scores.reduce((highest, current) => Math.max(highest, current), -Infinity)
  return { items: items.filter((_item, i) => scores[i] === score), score }
}

/** Writes what is repeated the most and how many times. Undefined if nothing is repeated: it would not be the most. */
function mostRepeated(values: string[], write: (value: string) => string): string | undefined {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  const { items, score } = best([...counts], ([, count]) => count)
  return score > 1 ? `${joinWords(items.map(([value]) => write(value)))}, ${String(score)}` : undefined
}

const nameOf = ({ name }: City) => name

/** Works out the curious facts. Those that cannot be known are left out, and the ties are written whole. */
export function travelFacts(trips: Trip[], home?: City): Fact[] {
  const cities = distinctCities(trips)
  const starts = trips.flatMap(({ dates }) => dates?.start ?? [])
  const farthest = home && best(cities, ({ location }) => distanceBetween(home.location, location))
  const northernmost = best(cities.filter(isTown), ({ location }) => location.lat)
  // As in the list of trips: of those in the same year, the one that only has the year is the oldest.
  const [first] = [...starts].sort()
  const oldest = trips.filter(({ dates }) => first && dates?.start === first).map(tripTitle)

  return [
    {
      label: 'Lo más lejos de casa',
      value: farthest && farthest.score > 0 && `${joinWords(farthest.items.map(nameOf))}, ${formatDistance(farthest.score)}`,
    },
    { label: 'País con más viajes', value: mostRepeated(trips.flatMap(({ countries }) => countries), countryName) },
    { label: 'Año con más viajes', value: mostRepeated(starts.map((start) => start.slice(0, 4)), String) },
    { label: 'Ciudad más al norte', value: joinWords(northernmost.items.map(nameOf)) },
    {
      label: 'Primer viaje apuntado',
      // Their names can have several cities, so it has to be clear where each one ends.
      value: first && `${oldest.length > 1 ? joinWords(oldest.map((title) => `«${title}»`)) : oldest[0]}, ${describeMonth(first)}`,
    },
  ].filter((fact): fact is Fact => Boolean(fact.value))
}
