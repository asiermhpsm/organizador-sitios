import { expect, test } from 'vitest'
import text from '../geo/outlines.json?raw'
import { countryView, drawOutline, drawWorld, mercator, shapeAt, WORLD, type Outlines, type Position } from './worldMap'

const OUTLINES = JSON.parse(text) as Outlines
const SIZE = { width: 390, height: 230 }

test('a country is seen in the middle, as large as it fits', () => {
  const { center, zoom } = countryView(OUTLINES, 'IT', SIZE)

  expect(Math.abs(center.lat - 42)).toBeLessThan(1)
  expect(Math.abs(center.lng - 12.5)).toBeLessThan(1)
  expect(zoom).toBeGreaterThan(3)
  expect(zoom).toBeLessThan(5)
})

test.each([['RU', 1], ['US', 1.5], ['FJ', 5.5], ['NZ', 4]])('%s, which crosses the 180 meridian, is not shown as the whole world', (code, maxZoom) => {
  const { zoom } = countryView(OUTLINES, code, SIZE)

  expect(zoom).toBeGreaterThan(0)
  expect(zoom).toBeLessThan(maxZoom + 1)
})

test.each(['VA', 'GI'])('%s, very small or without an outline, is seen with what surrounds it', (code) => {
  expect(countryView(OUTLINES, code, SIZE).zoom).toBe(6)
})

// From the formula of the projection: 180 degrees on each side end at 85.0511.
test.each([[0, 0], [45, 50.499], [-45, -50.499], [85.0511, 179.6], [90, 179.4], [-90, -179.4]])('the latitude %f is at %f in the flat map', (latitude, height) => {
  expect(Math.abs(mercator(latitude) - height)).toBeLessThan(0.7)
})

test('says in which shape a point is, or which is the nearest', () => {
  const square = (code: string, west: number, ...holes: [number, number][][]) => ({
    type: 'Feature' as const, properties: { code },
    geometry: {
      type: 'MultiPolygon' as const,
      coordinates: [[[[west, 0], [west + 4, 0], [west + 4, 4], [west, 4], [west, 0]] as [number, number][], ...holes]],
    },
  })
  const hole: [number, number][] = [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]]
  const outlines: Outlines = {
    type: 'FeatureCollection',
    features: [
      square('A', 0, hole), square('B', 10),
      { type: 'Feature', properties: { code: 'C' }, geometry: { type: 'Point', coordinates: [1.5, 1.4] } },
    ],
  }

  expect(shapeAt(outlines, { lat: 3, lng: 3 })).toBe('A')
  expect(shapeAt(outlines, { lat: 1, lng: 12 })).toBe('B')
  // In the hole, the nearest is the one that is only a point.
  expect(shapeAt(outlines, { lat: 1.5, lng: 1.5 })).toBe('C')
  expect(shapeAt(outlines, { lat: 4, lng: 9 })).toBe('B')
  expect(shapeAt(outlines, { lat: 4, lng: 5 })).toBe('A')
})

test('draws each ring of a shape, and a small square without an outline', () => {
  const double = ([x, y]: Position): [number, number] => [x * 2, y * 2]
  const [ring, other]: Position[][] = [[[0, 0], [10, 0], [10.26, 5], [0, 0]], [[1, 1], [2, 1], [2, 2], [1, 1]]]

  expect(drawOutline({ type: 'MultiPolygon', coordinates: [[ring], [other]] }, double))
    .toBe('M0.0 0.0L20.0 0.0L20.5 10.0L0.0 0.0ZM2.0 2.0L4.0 2.0L4.0 4.0L2.0 2.0Z')
  expect(drawOutline({ type: 'Point', coordinates: [5, 5] }, double)).toBe('M8.5 8.5h3v3h-3Z')
})

test('the world is as wide as asked, with each country where it is', () => {
  const { height, countries } = drawWorld(OUTLINES, 1000)
  const pointsOf = (code: string) => {
    const numbers = [...(countries.find((country) => country.code === code)?.path ?? '').matchAll(/-?[\d.]+/g)].map(Number)
    return numbers.flatMap((x, i) => (i % 2 === 0 ? [{ x, y: numbers[i + 1] }] : []))
  }

  expect(countries.map(({ code }) => code)).toEqual(OUTLINES.features.map(({ properties }) => properties.code))
  // The proportion of what is shown: 358 degrees wide, and from 56 south to 79.5 north.
  expect(height).toBe(Math.round(((mercator(WORLD.north) - mercator(WORLD.south)) * 1000) / 358))
  // Italy is in the middle, a little to the right, and higher than Australia.
  const italy = pointsOf('IT')
  expect(Math.min(...italy.map(({ x }) => x))).toBeGreaterThan(500)
  expect(Math.max(...italy.map(({ x }) => x))).toBeLessThan(560)
  expect(Math.max(...italy.map(({ y }) => y))).toBeLessThan(Math.min(...pointsOf('AU').map(({ y }) => y)))
  expect(Math.min(...italy.map(({ y }) => y)) / height).toBeCloseTo(0.44, 1)
  expect(Math.max(...pointsOf('CL').map(({ y }) => y)) / height).toBeCloseTo(1, 1)
  // No country has points without a place, not even the Antarctica.
  expect(countries.filter(({ path }) => path === '' || /NaN|Infinity/.test(path))).toEqual([])
})
