import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { placeDataArbitrary, samplePlace } from '../../tests/fixtures/places'
import { distanceBetween, formatDistance, nearestFirst, sortByDistance } from './distance'
import { locationsOf, toLocationFields } from './place'

const point = fc.record({
  lat: fc.integer({ min: -90e6, max: 90e6 }).map((n) => n / 1e6),
  lng: fc.integer({ min: -180e6, max: 180e6 }).map((n) => n / 1e6),
})
const HALF_TURN = Math.PI * 6_371_009

test.each([
  // One degree of a circle with the radius of the Earth.
  ['one degree of latitude', [40, -3], [41, -3], 111_195],
  ['one degree of longitude at the equator', [0, 10], [0, 11], 111_195],
  ['one degree of longitude at 60 degrees, half as long', [60, 10], [60, 11], 55_597],
  ['across the date line', [0, 179.5], [0, -179.5], 111_195],
  ['opposite points', [0, 0], [0, 180], HALF_TURN],
  ['Madrid and Barcelona', [40.4168, -3.7038], [41.3874, 2.1686], 505_000],
])('measures %s', (_name, [aLat, aLng], [bLat, bLng], expected) => {
  const distance = distanceBetween({ lat: aLat, lng: aLng }, { lat: bLat, lng: bLng })

  expect(Math.abs(distance - expected) / expected).toBeLessThan(0.002)
})

test('is zero only at the same point, the same in both directions and never over half a turn', () => {
  return fc.assert(fc.property(point, point, (a, b) => {
    const distance = distanceBetween(a, b)
    expect(distanceBetween(a, a)).toBe(0)
    expect(distanceBetween(b, a)).toBeCloseTo(distance, 3)
    expect(distance).toBeGreaterThanOrEqual(0)
    expect(distance).toBeLessThanOrEqual(HALF_TURN + 1)
  }))
})

test('measures any opposite points', () => {
  return fc.assert(fc.property(point, ({ lat, lng }) => {
    expect(distanceBetween({ lat, lng }, { lat: -lat, lng: lng + 180 })).toBeCloseTo(HALF_TURN, -1)
  }))
})

test.each([
  [0, '0 m'],
  [4, '0 m'],
  [5, '10 m'],
  [347, '350 m'],
  [994, '990 m'],
  [995, '1,0 km'],
  [1000, '1,0 km'],
  [1249, '1,2 km'],
  [9949, '9,9 km'],
  [9950, '10 km'],
  [15_400, '15 km'],
  [505_000, '505 km'],
])('writes %d metres as "%s"', (metres, text) => {
  expect(formatDistance(metres)).toBe(text)
})

const FAR = samplePlace({ name: 'Lejos', location: { lat: 41, lng: 0 } })
const NEAR = samplePlace({ name: 'Zona cercana', location: { lat: 40.001, lng: 0 } })
const TWIN = samplePlace({ name: 'Ático cercano', location: { lat: 40.001, lng: 0 } })
const LOST_B = samplePlace({ name: 'Bar perdido' })
const LOST_A = samplePlace({ name: 'Árbol perdido' })

test('puts the nearest first and those without a location last, by name when there is a tie', () => {
  const nearby = sortByDistance([LOST_B, FAR, NEAR, LOST_A, TWIN], { lat: 40, lng: 0 })

  expect(nearby.map(({ place }) => place)).toEqual([TWIN, NEAR, FAR, LOST_A, LOST_B])
  expect(nearby.map(({ distance }) => distance && Math.round(distance))).toEqual([111, 111, 111_195, undefined, undefined])
})

test('goes by name, without distances, when the position is unknown', () => {
  const nearby = sortByDistance([LOST_B, FAR, NEAR], undefined)

  expect(nearby).toEqual([LOST_B, FAR, NEAR].map((place) => ({ place, distance: undefined })))
})

describe('several locations', () => {
  const [near, middle, far] = [1, 2, 3].map((lat) => ({ lat, lng: 0 }))

  test('go from the nearest to the farthest, or in their order without a position', () => {
    expect(nearestFirst([middle, far, near], { lat: 0, lng: 0 }).map(({ location }) => location)).toEqual([near, middle, far])
    expect(nearestFirst([middle, far, near], { lat: 0, lng: 0 })[0].distance).toBeCloseTo(111_195, 0)
    expect(nearestFirst([middle, far, near], undefined)).toStrictEqual([{ location: middle }, { location: far }, { location: near }])
    expect(nearestFirst([], { lat: 0, lng: 0 })).toEqual([])
  })

  test('a place goes once in the list, by the nearest one', () => {
    const chain = samplePlace({ name: 'Cadena', location: far, moreLocations: [near] })
    const bar = samplePlace({ name: 'Bar', location: middle })

    expect(sortByDistance([bar, chain], { lat: 0, lng: 0 }).map(({ place }) => place.name)).toEqual(['Cadena', 'Bar'])
    expect(sortByDistance([bar, chain], { lat: 4, lng: 0 }).map(({ place }) => place.name)).toEqual(['Cadena', 'Bar'])
    expect(sortByDistance([bar, chain], { lat: 2, lng: 0 }).map(({ place }) => place.name)).toEqual(['Bar', 'Cadena'])
  })

  test('one more never makes the place farther, and the list never repeats it', () => fc.assert(
    fc.property(placeDataArbitrary, point, point, (data, position, added) => {
      const place = samplePlace(data)
      const larger = { ...place, ...toLocationFields([...locationsOf(place), added]) }
      const [before] = sortByDistance([place], position)
      const after = sortByDistance([larger], position)

      expect(after).toHaveLength(1)
      expect(after[0].distance).toBeLessThanOrEqual(before.distance ?? Infinity)
    }),
  ))
})
