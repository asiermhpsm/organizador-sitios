import { useEffect, useState } from 'react'
import type { ListedCity } from '../domain/cities'
import { loadCities } from '../platform/cityList'

/** Reads the list of cities as soon as a screen opens. Undefined while it is read, and `error` if it cannot be. */
export function useCities(): ListedCity[] | 'error' | undefined {
  const [cities, setCities] = useState<ListedCity[] | 'error'>()
  useEffect(() => {
    loadCities().then(setCities, () => { setCities('error') })
  }, [])
  return cities
}
