import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import decodingText from '../../tests/fixtures/plus-codes/decoding.csv?raw'
import shortText from '../../tests/fixtures/plus-codes/shortCodeTests.csv?raw'
import { formatCoordinates, parseCoordinates } from './coordinates'
import { distanceBetween } from './distance'
import { isComplete, locatePlusCode, parsePlusCode } from './plusCode'

const DIGITS = '23456789CFGHJMPQRVWX'

/** Rows of an official file of tests. */
const readRows = (text: string) => text.split('\n').filter((line) => line && !line.startsWith('#')).map((line) => line.split(','))

/** Writes the complete code of a point, only to test how it is read. */
function encode(lat: number, lng: number): string {
  let [north, east] = [Math.floor((lat + 90) * 8000 + 1e-6), Math.floor((lng + 180) * 8000 + 1e-6)]
  let code = ''
  for (let i = 0; i < 5; i += 1) {
    code = DIGITS[north % 20] + DIGITS[east % 20] + code
    north = Math.floor(north / 20)
    east = Math.floor(east / 20)
  }
  return `${code.slice(0, 8)}+${code.slice(8)}`
}

const degrees = (limit: number) => fc.double({ min: -limit, max: limit, noNaN: true })
const point = fc.record({ lat: degrees(89.99), lng: degrees(179.99) })

test('reads every code of the official tests', () => {
  const rows = readRows(decodingText)
  expect(rows).toHaveLength(420)

  for (const [code, , south, west, north, east] of rows) {
    const { lat, lng } = locatePlusCode(code)
    expect(lat, code).toBeCloseTo((Number(south) + Number(north)) / 2, 9)
    expect(lng, code).toBeCloseTo((Number(west) + Number(east)) / 2, 9)
  }
})

test('completes every short code of the official tests', () => {
  const rows = readRows(shortText).filter(([, , , , type]) => type !== 'S')
  expect(rows).toHaveLength(19)

  for (const [code, lat, lng, short] of rows) {
    const found = locatePlusCode(short.toUpperCase(), { lat: Number(lat), lng: Number(lng) })
    const expected = locatePlusCode(code)
    expect(found.lat, short).toBeCloseTo(expected.lat, 9)
    expect(found.lng, short).toBeCloseTo(expected.lng, 9)
  }
})

test('the code of any point is less than 10 metres away from it', () => fc.assert(
  fc.property(point, ({ lat, lng }) => {
    expect(distanceBetween({ lat, lng }, locatePlusCode(encode(lat, lng)))).toBeLessThan(10)
  }),
))

test('the end of the code is enough from any town less than 0.49 degrees away, also across the 180 meridian', () => fc.assert(
  fc.property(point, degrees(0.49), degrees(0.49), ({ lat, lng }, north, east) => {
    const wrapped = lng + east
    const near = {
      lat: Math.max(-90, Math.min(90, lat + north)),
      lng: wrapped > 180 ? wrapped - 360 : wrapped < -180 ? wrapped + 360 : wrapped,
    }
    const found = locatePlusCode(encode(lat, lng).slice(4), near)
    expect(distanceBetween({ lat, lng }, found)).toBeLessThan(10)
    expect(Math.abs(found.lng)).toBeLessThanOrEqual(180)
  }),
))

test.each([
  ['C875+G4 Madrid', 'C875+G4', 'Madrid'],
  ['  c875+g4   madrid, españa ', 'C875+G4', 'madrid, españa'],
  ['C875+G4, Madrid', 'C875+G4', 'Madrid'],
  ['C875+G4\nMadrid', 'C875+G4', 'Madrid'],
  ['C875+G4', 'C875+G4', ''],
  ['8CGRC875+G4', '8CGRC875+G4', ''],
  ['8CGRC875+G4 España', '8CGRC875+G4', 'España'],
  ['C875+G4X Madrid', 'C875+G4X', 'Madrid'],
])('reads %j', (text, code, town) => {
  expect(parsePlusCode(text)).toEqual({ code, town })
  expect(isComplete(code)).toBe(code.length > 9)
})

test.each([
  '', 'Madrid', 'C875', 'C875+', 'C875+G', 'C875+G4Madrid', 'C875+ G4', 'C87+G4', 'C875C+G4', 'CC875+G4', 'A875+G4', 'C875+I4',
  'C875-G4 Madrid', 'Madrid C875+G4', '40.41, -3.70', '8CGR0000+', 'FCGRC875+G4', '8WGRC875+G4', 'C875+G4567892', '2345+6',
])('does not take %j for a code', (text) => { expect(parsePlusCode(text)).toBeUndefined() })

test('coordinates are never a code, and no text breaks the app', () => fc.assert(
  fc.property(point, fc.string(), (location, text) => {
    expect(parsePlusCode(formatCoordinates(location))).toBeUndefined()
    const code = parsePlusCode(text)
    if (code) expect(parseCoordinates(formatCoordinates(locatePlusCode(code.code)))).toBeDefined()
  }),
))

test('any well written code gives a place that exists', () => fc.assert(
  fc.property(
    fc.stringMatching(/^[2-9C][2-9CFGHJMPQRV][2-9CFGHJMPQRVWX]{6}\+[2-9CFGHJMPQRVWX]{2,7}$/), point,
    (text, near) => {
      const { code } = parsePlusCode(text) ?? { code: '' }
      for (const location of [locatePlusCode(code), locatePlusCode(code.slice(4), near)]) {
        expect(parseCoordinates(formatCoordinates(location))).toBeDefined()
      }
    },
  ),
))
