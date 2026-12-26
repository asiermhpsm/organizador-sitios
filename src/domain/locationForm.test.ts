import { expect, test } from 'vitest'
import { explainLocation, UNREAD_CODE, WRONG_COORDINATES } from './locationForm'

test('explains why a text is not a location', () => {
  expect(explainLocation('Madrid')).toBe(WRONG_COORDINATES)
  expect(explainLocation('95, 200')).toBe(WRONG_COORDINATES)
  expect(explainLocation('C875+G4')).toBe(UNREAD_CODE)
})
