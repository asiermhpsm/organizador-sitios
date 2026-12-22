import { useCallback, useEffect, useRef, useState } from 'react'
import type { Coordinates } from '../domain/place'

const TIMEOUT_MS = 10_000

export type LocationProblem = 'denied' | 'unavailable'

/** Position of the user with its margin of error in metres, or why it is unknown. */
export type LocationResult = { position: Coordinates; margin: number } | { problem: LocationProblem }

/** Asks the device where it is now. It never fails. */
export function locate(): Promise<LocationResult> {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        resolve({ position: { lat: coords.latitude, lng: coords.longitude }, margin: coords.accuracy })
      },
      ({ code, PERMISSION_DENIED }) => {
        resolve({ problem: code === PERMISSION_DENIED ? 'denied' : 'unavailable' })
      },
      { enableHighAccuracy: true, timeout: TIMEOUT_MS, maximumAge: 0 },
    )
  })
}

/** Where the user is. While it is being looked for, there is neither a position nor a problem. */
export interface UserLocation {
  position?: Coordinates
  problem?: LocationProblem
  retry: () => void
}

/** Locates the user when the app opens and every time they come back to it. It is never saved. */
export function useUserLocation(): UserLocation {
  const [current, setCurrent] = useState<Omit<UserLocation, 'retry'>>({})
  const latest = useRef(0)

  const update = useCallback(async () => {
    latest.current += 1
    const request = latest.current
    const result = await locate()
    // A request that was left waiting in the background must not replace a newer one.
    if (request === latest.current) setCurrent(result)
  }, [])

  useEffect(() => {
    const onReturn = () => { if (document.visibilityState === 'visible') void update() }
    void update()
    document.addEventListener('visibilitychange', onReturn)
    return () => { document.removeEventListener('visibilitychange', onReturn) }
  }, [update])

  return {
    ...current,
    retry: () => {
      setCurrent({})
      void update()
    },
  }
}
