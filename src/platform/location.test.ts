import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { changeVisibility, fakeGeolocation } from '../../tests/fixtures/geolocation'
import { locate, useUserLocation } from './location'

test('returns the position and its margin, asking for a new and precise one', async () => {
  const { requests } = fakeGeolocation()
  const result = locate()

  requests[0].succeed(40.41, -3.7, 12)

  expect(await result).toEqual({ position: { lat: 40.41, lng: -3.7 }, margin: 12 })
  expect(requests[0].options).toEqual({ enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 })
})

test.each([['denied', 'denied'], ['timeout', 'unavailable']] as const)(
  'explains a failure without throwing: %s',
  async (reason, problem) => {
    const { requests } = fakeGeolocation()
    const result = locate()

    requests[0].fail(reason)

    expect(await result).toEqual({ problem })
  },
)

/** Opens the app in an invented device. `answer` runs one answer and waits for its effects. */
function setUp() {
  const { requests } = fakeGeolocation()
  const { result, unmount } = renderHook(() => useUserLocation())
  const answer = (action: () => void) => act(async () => { action(); await Promise.resolve() })
  return { requests, result, unmount, answer }
}

test('locates the user when the app opens', async () => {
  const { requests, result, answer } = setUp()
  expect(result.current).toEqual({ retry: result.current.retry })
  expect(requests).toHaveLength(1)

  await answer(() => { requests[0].succeed(40.41, -3.7) })

  expect(result.current.position).toEqual({ lat: 40.41, lng: -3.7 })
  expect(result.current.problem).toBeUndefined()
})

test('locates again when the user returns, keeping the last position meanwhile', async () => {
  const { requests, result, answer } = setUp()
  await answer(() => { requests[0].succeed(40, 0) })

  await answer(() => { changeVisibility('hidden') })
  expect(requests).toHaveLength(1)
  await answer(() => { changeVisibility('visible') })
  expect(requests).toHaveLength(2)
  expect(result.current.position).toEqual({ lat: 40, lng: 0 })

  await answer(() => { requests[1].succeed(41, 0) })
  expect(result.current.position).toEqual({ lat: 41, lng: 0 })
})

test('forgets an old position when the new one fails', async () => {
  const { requests, result, answer } = setUp()
  await answer(() => { requests[0].succeed(40, 0) })
  await answer(() => { changeVisibility('visible') })

  await answer(() => { requests[1].fail('timeout') })

  expect(result.current.position).toBeUndefined()
  expect(result.current.problem).toBe('unavailable')
})

test('ignores a late answer to an old request', async () => {
  const { requests, result, answer } = setUp()
  await answer(() => { changeVisibility('visible') })
  await answer(() => { requests[1].succeed(41, 0) })

  await answer(() => { requests[0].fail('timeout') })

  expect(result.current.position).toEqual({ lat: 41, lng: 0 })
})

test('tries again on request, showing that it is looking', async () => {
  const { requests, result, answer } = setUp()
  await answer(() => { requests[0].fail('denied') })
  expect(result.current.problem).toBe('denied')

  await answer(() => { result.current.retry() })
  expect(result.current.problem).toBeUndefined()

  await answer(() => { requests[1].succeed(40, 0) })
  expect(result.current.position).toEqual({ lat: 40, lng: 0 })
})

test('stops watching when it is closed', async () => {
  const { requests, unmount, answer } = setUp()
  unmount()

  await answer(() => { changeVisibility('visible') })

  expect(requests).toHaveLength(1)
})
