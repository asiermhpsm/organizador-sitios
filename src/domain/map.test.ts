import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { sampleIdea } from '../../tests/fixtures/ideas'
import { samplePlace } from '../../tests/fixtures/places'
import {
  describeMissing, groupingZoom, groupPlaces, initialView, isNear, MAX_ZOOM, pinId, PIN_SIZE, placesOnMap, viewToSeparate,
  withoutRepeated,
  type LocatedPlace, type MapView,
} from './map'
import type { Coordinates, Place } from './place'

const at = (lat: number, lng: number, name = 'Sitio') =>
  samplePlace({ name, location: { lat, lng } }) as Place & { location: Coordinates }
const names = (places: LocatedPlace[]) => places.map(({ name }) => name)

const SCREEN = { width: 390, height: 540 }

/** Pixels from the centre of a view to a point, calculated apart from the code under test. */
function pixelsFromCenter({ center, zoom }: MapView, { lat, lng }: Coordinates) {
  const scale = 512 * 2 ** zoom
  const mercator = (degrees: number) => Math.log(Math.tan(Math.PI / 4 + (degrees * Math.PI) / 360)) / (2 * Math.PI)
  const turn = (((lng - center.lng) % 360) + 540) % 360 - 180
  return { x: (turn / 360) * scale, y: (mercator(center.lat) - mercator(lat)) * scale }
}

const location = (limit = 85) => fc.record({
  lat: fc.double({ min: -limit, max: limit, noNaN: true }),
  lng: fc.double({ min: -180, max: 180, noNaN: true }),
}, { noNullPrototype: true })
/** Places in a small area, so that many of them touch each other. */
const nearbyPlaces = fc.array(fc.tuple(fc.integer({ min: 0, max: 60 }), fc.integer({ min: 0, max: 60 })), {
  minLength: 1, maxLength: 60,
}).map((points) => points.map(([lat, lng]) => at(40.4 + lat / 2000, -3.7 + lng / 2000)))
const anyZoom = fc.integer({ min: 0, max: MAX_ZOOM * 2 }).map((half) => half / 2)

describe('placesOnMap and describeMissing', () => {
  const located = at(40, -3)
  const lost = samplePlace()

  test('only the places and ideas that meet the filters and have a location are drawn', () => {
    const idea = sampleIdea({ location: { lat: 42, lng: -3 } })

    expect(placesOnMap({ matching: [lost, located], unknown: [at(41, -3)], ideas: [sampleIdea(), idea] }))
      .toEqual([located, idea])
  })

  test('a place with several locations is drawn in each of them, saying which one it is', () => {
    const place = samplePlace({
      id: 'cafe', location: { lat: 1, lng: 1, label: 'Sol' }, moreLocations: [{ lat: 2, lng: 2 }, { lat: 3, lng: 3, label: 'Sur' }],
    })

    const drawn = placesOnMap({ matching: [place, located], unknown: [], ideas: [] })

    expect(drawn.map(({ zone, location: { lat } }) => [zone, lat]))
      .toEqual([['Sol', 1], ['2, 2', 2], ['Sur', 3], [undefined, 40]])
    expect(drawn.slice(0, 3).map(({ id }) => id)).toEqual(['cafe', 'cafe', 'cafe'])
    // Each one is only in its own location.
    expect(drawn.every((pin) => !('moreLocations' in pin && pin.moreLocations))).toBe(true)
    expect(drawn.map(pinId).slice(0, 2)).toEqual(['cafe 1, 1', 'cafe 2, 2'])
    expect(describeMissing({ matching: [place], unknown: [] })).toBeUndefined()
  })

  test('leaves each thing once, in its first position', () => {
    expect(withoutRepeated(['b1', 'a1', 'b2', 'c1', 'a2'], ([letter]) => letter)).toEqual(['b1', 'a1', 'c1'])
  })

  test.each([
    [[located], [], undefined],
    [[], [], undefined],
    [[located, lost], [], 'Fuera del mapa: 1 sitio sin ubicación.'],
    [[lost, lost], [], 'Fuera del mapa: 2 sitios sin ubicación.'],
    [[located], [located], 'Fuera del mapa: 1 sitio sin dato para los filtros.'],
    [[lost, lost], [located], 'Fuera del mapa: 2 sitios sin ubicación y 1 sin dato para los filtros.'],
  ])('says what is missing (%#)', (matching, unknown, expected) => {
    expect(describeMissing({ matching, unknown })).toBe(expected)
  })
})

describe('groupPlaces', () => {
  test('separates or joins two places depending on the zoom', () => {
    // One degree of longitude is 512 * 2^zoom / 360 pixels: 45.5 at zoom 5.
    const places = [at(0, 0, 'A'), at(0, 1, 'B')]

    expect(groupPlaces(places, 5).map((group) => names(group.places))).toEqual([['A'], ['B']])
    expect(groupPlaces(places, 4.5).map((group) => names(group.places))).toEqual([['A', 'B']])
  })

  test('also measures from north to south', () => {
    const places = [at(0, 0), at(1, 0)]

    expect(groupPlaces(places, 5)).toHaveLength(2)
    expect(groupPlaces(places, 4.5)).toHaveLength(1)
  })

  test('a place alone keeps its exact location', () => {
    expect(groupPlaces([at(40.4123456, -3.7123456)], 10)[0].center).toEqual({ lat: 40.4123456, lng: -3.7123456 })
  })

  test('a group is in the middle of its places, and each of them counts the same', () => {
    const [{ center }] = groupPlaces([at(0, 0), at(0, 0), at(0, 0.3)], 4)

    expect(center.lat).toBeCloseTo(0, 9)
    expect(center.lng).toBeCloseTo(0.1, 9)
    // Near the equator the map is almost not stretched from north to south.
    expect(groupPlaces([at(0, 0), at(0, 0), at(0.3, 0)], 4)[0].center.lat).toBeCloseTo(0.1, 5)
  })

  test('a group that moves when it grows joins the ones it reaches', () => {
    // At zoom 5 they touch under 0.967 degrees. A and C do not, until B joins A.
    const places = [at(0, 0, 'A'), at(0, 1.3, 'C'), at(0, 0.8, 'B')]

    expect(groupPlaces(places, 5).map((group) => names(group.places).sort())).toEqual([['A', 'B', 'C']])
  })

  test('joins places at both sides of the 180 meridian', () => {
    const groups = groupPlaces([at(0, 179.9), at(0, -179.7)], 4)

    expect(groups).toHaveLength(1)
    expect(groups[0].center.lng).toBeCloseTo(-179.9, 9)
  })

  test('places in the same point are always together, even at the poles', () => {
    expect(groupPlaces([at(90, 0), at(90, 0), at(-90, 0), at(-90, 0)], MAX_ZOOM)).toHaveLength(2)
  })

  test('joins the same places as when comparing each one with all the others', () => {
    /** The same groups, without looking for the shortest way to find them. */
    const compareAll = (places: LocatedPlace[], zoom: number) => {
      const groups: { places: LocatedPlace[]; center: Coordinates }[] = []
      for (const place of places) {
        let group = { places: [place], center: place.location as Coordinates }
        for (;;) {
          const { center } = group
          const touching = groups.findIndex((other) => {
            const { x, y } = pixelsFromCenter({ center, zoom }, other.center)
            return Math.hypot(x, y) < PIN_SIZE
          })
          if (touching === -1) break
          const [other] = groups.splice(touching, 1)
          const all = [...other.places, ...group.places]
          group = { places: all, center: middleOf(other, group, zoom) }
        }
        groups.push(group)
      }
      return groups.map((group) => group.places.map(({ id }) => id))
    }
    /** Middle point of two groups on the flat map, where each place counts the same. */
    const middleOf = (a: { places: unknown[]; center: Coordinates }, b: typeof a, zoom: number): Coordinates => {
      const { x, y } = pixelsFromCenter({ center: b.center, zoom }, a.center)
      const weight = a.places.length / (a.places.length + b.places.length)
      const scale = 512 * 2 ** zoom
      const mercator = Math.log(Math.tan(Math.PI / 4 + (b.center.lat * Math.PI) / 360)) - (y * weight * 2 * Math.PI) / scale
      const lng = b.center.lng + (x * weight * 360) / scale
      return { lat: ((2 * Math.atan(Math.exp(mercator)) - Math.PI / 2) * 180) / Math.PI, lng: ((lng + 540) % 360) - 180 }
    }
    const spread = fc.array(location(80), { minLength: 1, maxLength: 80 }).map((points) => points.map(({ lat, lng }) => at(lat, lng)))
    // Around the 180 meridian, where the map ends and starts again.
    const edge = nearbyPlaces.map((places) => places.map(({ location: { lat, lng } }) => (
      at(lat, lng > -3.685 ? lng - 176.315 : lng + 183.685)
    )))

    return fc.assert(fc.property(
      fc.oneof(fc.tuple(spread, fc.integer({ min: 0, max: 5 })), fc.tuple(fc.oneof(nearbyPlaces, edge), fc.integer({ min: 9, max: 16 }))),
      ([places, zoom]) => {
        expect(groupPlaces(places, zoom).map((group) => group.places.map(({ id }) => id))).toEqual(compareAll(places, zoom))
      },
    ))
  })

  test('no place is lost or repeated, and no two groups touch', () => fc.assert(
    fc.property(nearbyPlaces, anyZoom, (places, zoom) => {
      const groups = groupPlaces(places, zoom)

      expect(groups.flatMap((group) => group.places.map(({ id }) => id)).sort()).toEqual(places.map(({ id }) => id).sort())
      for (const [i, a] of groups.entries()) {
        for (const b of groups.slice(i + 1)) {
          const { x, y } = pixelsFromCenter({ center: a.center, zoom }, b.center)
          expect(Math.hypot(x, y)).toBeGreaterThan(PIN_SIZE - 0.001)
        }
      }
    }),
  ))
})

test.each([[14, 14], [14.4, 14], [14.5, 14.5], [14.99, 14.5], [14.4999999, 14.5], [0, 0]])(
  'at zoom %d places are grouped as at %d', (zoom, expected) => {
    expect(groupingZoom(zoom)).toBe(expected)
  },
)

test.each([
  // At zoom 0 one pixel is 0.703 degrees of longitude, and the screen measures 100 x 200.
  [{ lat: 0, lng: 100 }, 1.5, true],
  [{ lat: 0, lng: 106 }, 1.5, false],
  [{ lat: 0, lng: -100 }, 1.5, true],
  [{ lat: 0, lng: -106 }, 1.5, false],
  [{ lat: 0, lng: 100 }, 1, false],
  // The place at 80 degrees is 198.5 pixels away.
  [{ lat: 80, lng: 0 }, 1, true],
  [{ lat: 80, lng: 0 }, 0.99, false],
  [{ lat: -80, lng: 0 }, 1, true],
  [{ lat: -80, lng: 0 }, 0.99, false],
])('says whether %o is at less than %d screens', (point, screens, expected) => {
  expect(isNear(point, { center: { lat: 0, lng: 0 }, zoom: 0 }, { width: 100, height: 200 }, screens)).toBe(expected)
})

test('measures the short way across the 180 meridian, and more the closer the view is', () => {
  const isClose = (zoom: number) =>
    isNear({ lat: 0, lng: -179 }, { center: { lat: 0, lng: 179 }, zoom }, { width: 100, height: 100 }, 0.5)

  // Two degrees are 45.5 pixels at zoom 4.
  expect(isClose(4)).toBe(true)
  expect(isClose(5)).toBe(false)
})

describe('initialView', () => {
  const user = { lat: 40.4, lng: -3.7 }
  const near = [1, 2, 3, 4, 5].map((i) => at(40.4 + i / 1000, -3.7))

  const isInside = (view: MapView, point: Coordinates) => {
    const { x, y } = pixelsFromCenter(view, point)
    return Math.abs(x) <= SCREEN.width / 2 - 55.999 && Math.abs(y) <= SCREEN.height / 2 - 55.999
  }

  test('shows the user and their five nearest places, and no farther', () => {
    const view = initialView([at(41, -3.7), ...near], user, SCREEN)

    expect(view).toEqual(initialView(near, user, SCREEN))
    expect(view.center.lat).toBeCloseTo(40.4025, 5)
    expect(view.center.lng).toBeCloseTo(-3.7, 9)
    expect([user, ...near.map((place) => place.location)].every((point) => isInside(view, point))).toBe(true)
    expect(isInside(view, { lat: 41, lng: -3.7 })).toBe(false)
  })

  test('counts each place once, in its nearest location', () => {
    const chain = samplePlace({ location: { lat: 41, lng: -3.7 }, moreLocations: [1, 2, 3].map((i) => ({ lat: 40.4 - i / 1000, lng: -3.7 })) })
    const pins = placesOnMap({ matching: [chain, ...near.slice(0, 4), at(40.45, -3.7)], unknown: [], ideas: [] })

    expect(initialView(pins, user, SCREEN)).toEqual(initialView([at(40.399, -3.7), ...near.slice(0, 4)], user, SCREEN))
  })

  test('shows all the places without a position', () => {
    const far = at(41, -3.7)
    const view = initialView([...near, far], undefined, SCREEN)

    expect([...near, far].every((place) => isInside(view, place.location))).toBe(true)
  })

  test('fills the screen in the direction that needs it', () => {
    // 100 degrees in 278 useful pixels, and in 428 when the screen is turned.
    const places = [at(0, -50), at(0, 50)]
    expect(initialView(places, undefined, SCREEN).zoom).toBeCloseTo(Math.log2(278 / ((512 * 100) / 360)), 9)
    expect(initialView(places, undefined, { width: 540, height: 390 }).zoom)
      .toBeCloseTo(Math.log2(428 / ((512 * 100) / 360)), 9)
    const vertical = initialView([at(-50, 0), at(50, 0)], undefined, SCREEN)
    expect(pixelsFromCenter(vertical, { lat: 50, lng: 0 }).y).toBeCloseTo(-214, 6)
  })

  test('does not come too close when there is only one point', () => {
    expect(initialView([], user, SCREEN).zoom).toBe(15)
    expect(initialView([at(1, 2)], undefined, SCREEN).zoom).toBe(15)
  })

  test('shows Spain when there is nothing else', () => {
    expect(initialView([], undefined, SCREEN)).toEqual({ center: { lat: 40, lng: -3.7 }, zoom: 4.5 })
  })

  test('takes the short way between places at both sides of the 180 meridian', () => {
    const view = initialView([at(0, 179), at(0, -178), at(0, 178)], undefined, SCREEN)

    expect(Math.abs(view.center.lng)).toBeCloseTo(180, 9)
    expect(view.zoom).toBeGreaterThan(5)
  })

  test('is valid even before the screen has a size', () => {
    const view = initialView(near, user, { width: 0, height: 0 })

    expect(view.zoom).toBeGreaterThanOrEqual(0)
    expect(view.center.lat).toBeCloseTo(40.4025, 5)
  })

  test('contains everything it should wherever it is', () => fc.assert(
    fc.property(fc.array(location(), { minLength: 1, maxLength: 5 }), fc.option(location(), { nil: undefined }), (points, position) => {
      const view = initialView(points.map(({ lat, lng }) => at(lat, lng)), position, SCREEN)

      // At zoom 0 the whole world is on the screen and it cannot be smaller.
      if (view.zoom > 0) {
        for (const point of position ? [position, ...points] : points) expect(isInside(view, point)).toBe(true)
      }
      expect(view.zoom).toBeLessThanOrEqual(15)
    }),
  ))
})

describe('viewToSeparate', () => {
  test('comes close enough to see the places apart', () => {
    const places = [at(40.4, -3.7), at(40.401, -3.7), at(40.4, -3.701)]
    const view = viewToSeparate(places, SCREEN)

    expect(view).toBeDefined()
    expect(groupPlaces(places, view?.zoom ?? 0).length).toBeGreaterThan(1)
    expect(view?.center.lat).toBeCloseTo(40.4005, 6)
    expect(view?.center.lng).toBeCloseTo(-3.7005, 9)
  })

  test('comes closer than needed to see them all when they still touch', () => {
    // In a tiny screen they fit at a zoom where they are still together.
    const places = [at(40.4, -3.7), at(40.4, -3.699)]
    const view = viewToSeparate(places, { width: 100, height: 100 })

    expect(view?.zoom).toBe(15)
    expect(groupPlaces(places, 14.5)).toHaveLength(1)
    expect(groupPlaces(places, 15)).toHaveLength(2)
  })

  test('has no answer for places that are too close', () => {
    expect(viewToSeparate([at(40.4, -3.7), at(40.4, -3.7)], SCREEN)).toBeUndefined()
    expect(viewToSeparate([at(40.4, -3.7), at(40.40002, -3.7)], SCREEN)).toBeUndefined()
  })

  test('always divides the group, within the zoom allowed', () => fc.assert(
    fc.property(nearbyPlaces, (places) => {
      const view = viewToSeparate(places, SCREEN)

      expect(view === undefined).toBe(groupPlaces(places, MAX_ZOOM).length === 1)
      if (view) {
        expect(view.zoom).toBeLessThanOrEqual(MAX_ZOOM)
        expect(groupPlaces(places, view.zoom).length).toBeGreaterThan(1)
      }
    }),
  ))
})
