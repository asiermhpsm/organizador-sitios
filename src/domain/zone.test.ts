import { expect, test } from 'vitest'
import { describeZone, toZone } from './zone'

const location = { lat: 40.42, lng: -3.7 }

test('a zone says where it is: its address, its region or its country', () => {
  expect(toZone({ city: { name: 'Sol', country: 'ES', location }, region: 'Madrid, España' }))
    .toEqual({ name: 'Sol', address: 'Madrid, España', location })
  expect(toZone({ city: { name: 'Toledo', country: 'ES', location } })).toEqual({ name: 'Toledo', address: 'España', location })
  // The service does not always say anything more.
  expect(toZone({ city: { name: 'Sol', country: '', location }, region: '' })).toEqual({ name: 'Sol', address: '', location })
})

test('writes a zone with what is known', () => {
  expect(describeZone({ name: 'Sol', address: 'Madrid', location })).toBe('Sol, Madrid')
  expect(describeZone({ name: 'Sol', address: '', location })).toBe('Sol')
})
