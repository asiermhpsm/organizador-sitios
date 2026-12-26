import { expect, test } from 'vitest'
import { cleanLocation, isSamePoint, readLocationText } from './locationText'

test.each([
  ['C875+G4 Madrid', { kind: 'code', code: { code: 'C875+G4', town: 'Madrid' }, certain: true }],
  ['8CGRC875+G4', { kind: 'code', code: { code: '8CGRC875+G4', town: '' }, certain: true }],
  [' c875+g4 ', { kind: 'code', code: { code: 'C875+G4', town: '' }, certain: false }],
  [' (40.41, -3.70) ', { kind: 'coordinates', location: { lat: 40.41, lng: -3.7 } }],
  [' Café Alfil ', { kind: 'name', name: 'Café Alfil' }],
  ['Calle Mayor, 3', { kind: 'name', name: 'Calle Mayor, 3' }],
  // A name can be a number.
  ['1906', { kind: 'name', name: '1906' }],
  ['', { kind: 'name', name: '' }],
  ['95.1, 200', { kind: 'wrong' }],
  ['40,41 -3,70', { kind: 'wrong' }],
  ['40.41', { kind: 'wrong' }],
  ['+34 5, 3', { kind: 'wrong' }],
])('reads "%s"', (text, expected) => {
  expect(readLocationText(text)).toEqual(expected)
})

test('a location is saved with 6 decimals and without an empty name', () => {
  expect(cleanLocation({ lat: 40.41000004, lng: -3.70000049, label: ' Sol ' })).toStrictEqual({ lat: 40.41, lng: -3.7, label: 'Sol' })
  expect(cleanLocation({ lat: -0.00000001, lng: 1, label: '  ' })).toStrictEqual({ lat: 0, lng: 1 })
  expect(cleanLocation({ lat: 1, lng: 1 })).toStrictEqual({ lat: 1, lng: 1 })
})

test('two locations are the same one if they are saved equal', () => {
  expect(isSamePoint({ lat: 40.41, lng: -3.7 }, { lat: 40.4100001, lng: -3.7000001 })).toBe(true)
  expect(isSamePoint({ lat: 40.41, lng: -3.7 }, { lat: 40.41001, lng: -3.7 })).toBe(false)
})
