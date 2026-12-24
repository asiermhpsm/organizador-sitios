import { parseCities, type ListedCity } from '../domain/cities'

let loaded: Promise<ListedCity[]> | undefined

/** Reads the list of cities that is inside the app. It is large, so it is only read when needed, and once. */
export function loadCities(): Promise<ListedCity[]> {
  loaded ??= import('../geo/cities.txt?raw').then(
    ({ default: text }) => parseCities(text),
    (error: unknown) => {
      // The next time it is tried again.
      loaded = undefined
      throw error
    },
  )
  return loaded
}
