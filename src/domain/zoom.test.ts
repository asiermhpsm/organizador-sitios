import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { fitInside, moveZoom, NO_ZOOM, readFingers, type Fingers, type Zoom } from './zoom'

const AREA = { width: 400, height: 800 }
/** A landscape photo, whole on the screen. */
const PHOTO = { width: 400, height: 300 }

const one = (x: number, y: number): Fingers => ({ x, y, distance: 0 })
const two = (x: number, y: number, distance: number): Fingers => ({ x, y, distance })
const move = (zoom: Zoom, from: Fingers, to: Fingers) => moveZoom(zoom, from, to, PHOTO, AREA)

test.each([
  ['a landscape photo', { width: 1600, height: 1200 }, { width: 400, height: 300 }],
  ['a portrait photo', { width: 900, height: 1600 }, { width: 400, height: 1600 * (400 / 900) }],
  ['a very tall photo', { width: 100, height: 1600 }, { width: 50, height: 800 }],
  ['a small photo, which is enlarged', { width: 200, height: 100 }, { width: 400, height: 200 }],
])('shows whole %s', (_case, photo, size) => {
  expect(fitInside(photo, AREA)).toEqual(size)
})

test('reads one finger and two', () => {
  expect(readFingers([{ x: 10, y: -20 }])).toEqual({ x: 10, y: -20, distance: 0 })
  expect(readFingers([{ x: 0, y: 0 }, { x: 30, y: 40 }])).toEqual({ x: 15, y: 20, distance: 50 })
})

test('separating the fingers enlarges the photo around them', () => {
  expect(move(NO_ZOOM, two(0, 0, 100), two(0, 0, 200))).toEqual({ scale: 2, x: 0, y: 0 })
  expect(move(NO_ZOOM, two(100, 0, 100), two(100, 0, 200))).toEqual({ scale: 2, x: -100, y: 0 })
})

test('one finger moves an enlarged photo, up to its edges', () => {
  const zoom = { scale: 4, x: 0, y: 0 }

  expect(move(zoom, one(0, 0), one(50, -30))).toEqual({ scale: 4, x: 50, y: -30 })
  expect(move(zoom, one(0, 0), one(5000, 5000))).toEqual({ scale: 4, x: 600, y: 200 })
  expect(move(zoom, one(0, 0), one(-5000, -5000))).toEqual({ scale: 4, x: -600, y: -200 })
})

test('a photo that does not fill the area stays in its middle', () => {
  expect(move({ scale: 2, x: 0, y: 0 }, one(0, 0), one(0, 90))).toEqual({ scale: 2, x: 0, y: 0 })
  expect(move(NO_ZOOM, one(0, 0), one(90, 90))).toEqual(NO_ZOOM)
})

test('it goes from whole to four times larger, and no further', () => {
  expect(move({ scale: 2, x: 200, y: 0 }, two(0, 0, 200), two(0, 0, 10))).toEqual(NO_ZOOM)
  expect(move({ scale: 2, x: 0, y: 0 }, two(0, 0, 10), two(0, 0, 500)).scale).toBe(4)
})

test('fingers in the same point do not change the size', () => {
  expect(move({ scale: 2, x: 0, y: 0 }, two(0, 0, 0), two(0, 0, 80)).scale).toBe(2)
  expect(move({ scale: 2, x: 0, y: 0 }, two(0, 0, 80), two(0, 0, 0)).scale).toBe(2)
})

const point = fc.record({ x: fc.integer({ min: -200, max: 200 }), y: fc.integer({ min: -400, max: 400 }) })
const fingers = fc.tuple(point, fc.integer({ min: 20, max: 400 })).map(([centre, distance]) => ({ ...centre, distance }))

test('however the fingers move, the photo never leaves its edges, and what is under them stays there', () => fc.assert(
  fc.property(fc.array(fingers, { minLength: 2, maxLength: 12 }), (steps) => {
    let zoom = NO_ZOOM
    for (let i = 1; i < steps.length; i += 1) {
      const [from, to] = [steps[i - 1], steps[i]]
      const next = move(zoom, from, to)

      expect(next.scale).toBeGreaterThanOrEqual(1)
      expect(next.scale).toBeLessThanOrEqual(4)
      for (const [axis, side] of [['x', 'width'], ['y', 'height']] as const) {
        const limit = Math.max(0, (PHOTO[side] * next.scale - AREA[side]) / 2)
        expect(Math.abs(next[axis])).toBeLessThanOrEqual(limit)
        if (Math.abs(next[axis]) < limit) {
          expect((to[axis] - next[axis]) / next.scale).toBeCloseTo((from[axis] - zoom[axis]) / zoom.scale, 6)
        }
      }
      zoom = next
    }
  }),
))
