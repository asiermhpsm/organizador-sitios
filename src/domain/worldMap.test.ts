import { expect, test } from 'vitest'
import text from '../geo/outlines.json?raw'
import { countryView, type Outlines } from './worldMap'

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
