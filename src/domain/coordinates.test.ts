import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { formatCoordinates, parseCoordinates } from './coordinates'

test.each([
  ['40.4168, -3.7038', 40.4168, -3.7038],
  ['40.4168,-3.7038', 40.4168, -3.7038],
  ['  (40.4168, -3.7038)  ', 40.4168, -3.7038],
  ['( 40.4168 , -3.7038 )', 40.4168, -3.7038],
  ['+40, 3', 40, 3],
  ['90, 180', 90, 180],
  ['-90, -180', -90, -180],
  ['40.41677541234, -3.70379021234', 40.416775, -3.70379],
  ['0, -0.0000001', 0, 0],
])('reads "%s"', (text, lat, lng) => {
  expect(parseCoordinates(text)).toEqual({ lat, lng })
})

test.each([
  '', 'Madrid', '40.4168', '40.4168 -3.7038', '40,4168, -3,7038', '90.1, 0', '-90.1, 0', '0, 180.1', '0, -180.1',
  '40., 3', 'x 40, 3', '40, 3 x', 'https://maps.app.goo.gl/abc', 'https://www.google.com/maps/@40.41,-3.70,15z',
])('rejects "%s"', (text) => {
  expect(parseCoordinates(text)).toBeUndefined()
})

test('writes with 6 decimals the exact position of the device', () => {
  expect(formatCoordinates({ lat: 40.41677541234, lng: -0.00000012 })).toBe('40.416775, 0')
})

test('reads back any coordinates it writes', () => {
  const degrees = (limit: number) => fc.integer({ min: -limit * 1e6, max: limit * 1e6 }).map((n) => n / 1e6 + 0)
  return fc.assert(fc.property(degrees(90), degrees(180), (lat, lng) => {
    expect(parseCoordinates(formatCoordinates({ lat, lng }))).toEqual({ lat, lng })
  }))
})
