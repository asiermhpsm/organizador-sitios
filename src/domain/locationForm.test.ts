import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { placeDataArbitrary, samplePlace } from '../../tests/fixtures/places'
import {
  addLocation, NO_LOCATIONS, openLocation, parseLocations, removeLocation, removeOpenLocation, REPEATED_LOCATION,
  toLocationsForm, UNREAD_CODE, WRONG_COORDINATES, type LocationsForm,
} from './locationForm'
import { locationsOf } from './place'

const SOL = { lat: 40.4169, lng: -3.7035, label: 'Sol' }
const NORTH = { lat: 40.4345, lng: -3.7038, label: 'Chamberí' }
const SOUTH = { lat: 40.3083, lng: -3.7327 }

const closed = (...locations: LocationsForm['closed']) => toLocationsForm(
  samplePlace({ location: locations[0], moreLocations: locations.slice(1) }),
)
/** Leaves out the reasons, for the changes that must work. */
const good = (result: LocationsForm | { error: string }) => {
  if ('error' in result) throw new Error(result.error)
  return result
}

test('a place without locations, or with one, is ready to write it', () => {
  expect(toLocationsForm(samplePlace())).toEqual({ coordinates: '', label: '', closed: [], openAt: 0 })
  expect(toLocationsForm(samplePlace({ location: SOL })))
    .toEqual({ coordinates: '40.4169, -3.7035', label: 'Sol', closed: [], openAt: 0 })
  expect(toLocationsForm(samplePlace({ location: SOUTH }))).toMatchObject({ label: '' })
})

test('with several, all of them are closed', () => {
  expect(closed(SOL, NORTH)).toStrictEqual({ coordinates: '', label: '', closed: [SOL, NORTH], openAt: undefined })
})

test('reads the one being written, without an empty label', () => {
  expect(parseLocations({ ...NO_LOCATIONS, coordinates: ' 40.4169, -3.7035 ', label: ' Sol ' })).toStrictEqual({ locations: [SOL] })
  expect(parseLocations({ ...NO_LOCATIONS, coordinates: '40.3083, -3.7327', label: '  ' })).toStrictEqual({ locations: [SOUTH] })
})

test('an empty one is not a location, even with a label', () => {
  expect(parseLocations({ ...NO_LOCATIONS, coordinates: '  ', label: 'Sol' })).toEqual({ locations: [] })
})

test.each([
  ['Madrid', WRONG_COORDINATES],
  ['C875+G4', UNREAD_CODE],
  ['40.4169, -3.7035', REPEATED_LOCATION],
  // The same point written in another way.
  ['(40.41690,-3.70350)', REPEATED_LOCATION],
])('does not accept "%s" beside another one', (coordinates, error) => {
  const form = { coordinates, label: '', closed: [SOL], openAt: 1 }

  expect(parseLocations(form)).toEqual({ error })
  expect(addLocation(form)).toEqual({ error })
  expect(openLocation(form, SOL)).toEqual({ error })
})

test('adding another one closes the one that was being written', () => {
  const first = good(addLocation({ ...NO_LOCATIONS, coordinates: '40.4169, -3.7035', label: 'Sol' }))
  expect(first).toEqual({ coordinates: '', label: '', closed: [SOL], openAt: 1 })

  expect(addLocation({ ...first, coordinates: '40.4345, -3.7038', label: 'Chamberí' }))
    .toEqual({ coordinates: '', label: '', closed: [SOL, NORTH], openAt: 2 })
  expect(addLocation(closed(SOL, NORTH))).toEqual({ coordinates: '', label: '', closed: [SOL, NORTH], openAt: 2 })
})

test('opening one and changing it keeps its place among the others', () => {
  const form = good(openLocation(closed(SOL, NORTH, SOUTH), NORTH))
  expect(form).toEqual({ coordinates: '40.4345, -3.7038', label: 'Chamberí', closed: [SOL, SOUTH], openAt: 1 })

  expect(parseLocations({ ...form, label: 'Norte' })).toEqual({ locations: [SOL, { ...NORTH, label: 'Norte' }, SOUTH] })
  // Opening another one keeps what was written in the first.
  expect(openLocation({ ...form, label: 'Norte' }, SOL))
    .toEqual({ coordinates: '40.4169, -3.7035', label: 'Sol', closed: [{ ...NORTH, label: 'Norte' }, SOUTH], openAt: 0 })
})

test('opening one forgets the empty one that was being written', () => {
  expect(openLocation(good(addLocation(closed(SOL, NORTH))), SOL))
    .toEqual({ coordinates: '40.4169, -3.7035', label: 'Sol', closed: [NORTH], openAt: 0 })
})

test('removing a closed one does not touch the one being written', () => {
  const form = good(openLocation(closed(SOL, NORTH, SOUTH), NORTH))

  expect(removeLocation(form, SOL)).toEqual({ ...form, closed: [SOUTH], openAt: 0 })
  expect(removeLocation(form, SOUTH)).toEqual({ ...form, closed: [SOL], openAt: 1 })
})

test('when only one is left, it is opened', () => {
  expect(removeLocation(closed(SOL, NORTH, SOUTH), NORTH)).toEqual(closed(SOL, SOUTH))
  expect(removeLocation(closed(SOL, NORTH), SOL)).toEqual(toLocationsForm(samplePlace({ location: NORTH })))
})

test('removing the one being written leaves the others closed, or opens the only one', () => {
  const adding = good(addLocation(closed(SOL, NORTH)))

  expect(removeOpenLocation({ ...adding, coordinates: 'Madrid' })).toEqual(closed(SOL, NORTH))
  expect(removeOpenLocation(good(openLocation(closed(SOL, NORTH), SOL)))).toEqual(toLocationsForm(samplePlace({ location: NORTH })))
  expect(removeOpenLocation({ ...NO_LOCATIONS, coordinates: '1, 1' })).toEqual(NO_LOCATIONS)
})

test('looking at the locations one by one changes nothing', () => fc.assert(
  fc.property(placeDataArbitrary, fc.array(fc.nat()), (data, turns) => {
    let form = toLocationsForm(data)
    for (const turn of turns) {
      if (form.closed.length > 0) form = good(openLocation(form, form.closed[turn % form.closed.length]))
    }

    expect(parseLocations(form)).toStrictEqual({ locations: locationsOf(data) })
  }),
))
