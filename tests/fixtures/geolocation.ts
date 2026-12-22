import { vi } from 'vitest'

const PERMISSION_DENIED = 1
const TIMEOUT = 3

/** What the invented device answers when the app asks for its position. */
export interface DeviceAnswer {
  succeed: (lat: number, lng: number, accuracy?: number) => void
  fail: (reason: 'denied' | 'timeout') => void
  options?: PositionOptions
}

/** Replaces the location of the device. Each request waits in `requests` until the test answers it. */
export function fakeGeolocation(): { requests: DeviceAnswer[] } {
  const requests: DeviceAnswer[] = []
  const getCurrentPosition: Geolocation['getCurrentPosition'] = (onSuccess, onError, options) => {
    requests.push({
      succeed: (latitude, longitude, accuracy = 10) => {
        onSuccess({ coords: { latitude, longitude, accuracy } } as GeolocationPosition)
      },
      fail: (reason) => {
        onError?.({
          code: reason === 'denied' ? PERMISSION_DENIED : TIMEOUT,
          PERMISSION_DENIED,
        } as GeolocationPositionError)
      },
      options,
    })
  }
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } })
  return { requests }
}

/** Simulates leaving the app or coming back to it. */
export function changeVisibility(state: DocumentVisibilityState): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}
