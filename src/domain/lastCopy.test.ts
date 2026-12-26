import { expect, test } from 'vitest'
import { describeLastCopy } from './lastCopy'

const at = new Date('2026-05-03T23:30:00').getTime()

test('writes the day of the last copy, and whether it left photos out', () => {
  expect(describeLastCopy({ at, withoutPhotos: false })).toBe('Última copia: 3 de mayo de 2026.')
  expect(describeLastCopy({ at, withoutPhotos: true })).toBe('Última copia: 3 de mayo de 2026, sin fotos.')
})

test('does not say that there is none when it is only unknown', () => {
  expect(describeLastCopy(undefined)).toBe('Última copia: no consta. Se apuntará cuando crees la próxima.')
})
