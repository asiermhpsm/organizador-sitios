import { afterEach, expect, test, vi } from 'vitest'
import { ALFIL_FAR, photonAnswer } from '../../tests/fixtures/photon'
import { findPlaces } from './geocoder'

/** Replaces the Internet. */
function fakeFetch(answer: () => Promise<Response>) {
  const fetch = vi.fn<typeof globalThis.fetch>(answer)
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => { vi.unstubAllGlobals() })

test('asks once for the text and the zone, and returns the places', async () => {
  const fetch = fakeFetch(() => Promise.resolve(Response.json(photonAnswer(ALFIL_FAR))))

  const result = await findPlaces('Café Alfil', { lat: 40.41677, lng: -3.70379 })

  expect(result).toEqual({
    places: [{ name: 'Café Alfil', address: 'Andalucía, España', location: { lat: 37.2, lng: -3.6 }, country: 'ES' }],
  })
  expect(fetch).toHaveBeenCalledTimes(1)
  const [url, options] = fetch.mock.calls[0]
  expect(url).toBe('https://photon.komoot.io/api/?q=Caf%C3%A9+Alfil&limit=10&lang=default&lat=40.4&lon=-3.7')
  expect(Object.keys(options ?? {})).toEqual(['signal'])
})

test('asks only for towns without saying where the user is', async () => {
  const fetch = fakeFetch(() => Promise.resolve(Response.json(photonAnswer())))

  await findPlaces('Vic', undefined, true)

  expect(fetch.mock.calls[0][0]).toBe('https://photon.komoot.io/api/?q=Vic&limit=10&lang=default&osm_tag=place')
})

test('finding nothing is not a problem', async () => {
  fakeFetch(() => Promise.resolve(Response.json(photonAnswer())))

  expect(await findPlaces('Bar')).toEqual({ places: [] })
})

test('gives up after 10 seconds', async () => {
  const stop = new AbortController()
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(stop.signal)
  vi.stubGlobal('fetch', vi.fn((_url: string, { signal }: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => { reject(new DOMException('Too late', 'TimeoutError')) })
  })))

  const result = findPlaces('Bar')
  expect(timeout).toHaveBeenCalledWith(10_000)
  stop.abort()

  expect(await result).toEqual({ problem: 'unavailable' })
})

test.each([
  ['an error', () => Promise.resolve(Response.json(photonAnswer(), { status: 500 }))],
  ['too many searches', () => Promise.resolve(Response.json(photonAnswer(), { status: 429 }))],
  ['a page instead of data', () => Promise.resolve(new Response('<html></html>'))],
  ['data in another format', () => Promise.resolve(Response.json({ message: 'Moved' }))],
  ['a refused connection', () => Promise.reject(new TypeError('Load failed'))],
])('explains that the service does not work after %s', async (_case, answer) => {
  fakeFetch(answer)

  expect(await findPlaces('Bar')).toEqual({ problem: 'unavailable' })
})

test('explains that there is no connection', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  fakeFetch(() => Promise.reject(new TypeError('Load failed')))

  expect(await findPlaces('Bar')).toEqual({ problem: 'offline' })
})
