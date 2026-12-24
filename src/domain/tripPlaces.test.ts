import { expect, test } from 'vitest'
import { samplePlace } from '../../tests/fixtures/places'
import { FLORENCE, ROME, sampleTrip } from '../../tests/fixtures/trips'
import { placesOfTrip, sortByCities, tripsToPlace } from './tripPlaces'

test('finds the places of a trip in their order, without those that no longer exist', () => {
  const places = [samplePlace({ id: 'a' }), samplePlace({ id: 'b' }), samplePlace({ id: 'c' })]

  expect(placesOfTrip(sampleTrip({ placeIds: ['c', 'gone', 'a'] }), places).map(({ id }) => id)).toEqual(['c', 'a'])
  expect(placesOfTrip(sampleTrip(), places)).toEqual([])
})

test('finds the trips to a place', () => {
  const trips = [sampleTrip({ placeIds: ['a', 'b'] }), sampleTrip(), sampleTrip({ placeIds: ['b'] })]

  expect(tripsToPlace('b', trips)).toEqual([trips[0], trips[2]])
  expect(tripsToPlace('c', trips)).toEqual([])
})

const PLACES = [
  samplePlace({ name: 'Sin ubicación' }),
  samplePlace({ name: 'Lejos', location: { lat: 40.41, lng: -3.7 } }),
  samplePlace({ name: 'Roma', location: { lat: 41.9, lng: 12.48 } }),
  samplePlace({ name: 'Florencia', location: { lat: 43.78, lng: 11.25 } }),
  samplePlace({ name: 'Bar' }),
]

test('puts first the places near any city of the trip, and at the end those without a location', () => {
  expect(sortByCities(PLACES, [ROME, FLORENCE]).map(({ place, nearness }) => [place.name, nearness])).toEqual([
    ['Florencia', 'a 0 m de Florencia'],
    ['Roma', 'a 1,1 km de Roma'],
    ['Lejos', 'a 1287 km de Florencia'],
    ['Bar', undefined],
    ['Sin ubicación', undefined],
  ])
})

test('a place with several locations counts by the nearest one to any city', () => {
  const chain = samplePlace({ name: 'Cadena', location: { lat: 40.41, lng: -3.7 }, moreLocations: [{ lat: 43.78, lng: 11.25 }] })

  expect(sortByCities([...PLACES, chain], [ROME, FLORENCE]).map(({ place, nearness }) => [place.name, nearness]).slice(0, 2))
    .toEqual([['Cadena', 'a 0 m de Florencia'], ['Florencia', 'a 0 m de Florencia']])
})

test('without cities, the places go by name', () => {
  expect(sortByCities(PLACES, []).map(({ place, nearness }) => [place.name, nearness])).toEqual([
    ['Bar', undefined], ['Florencia', undefined], ['Lejos', undefined], ['Roma', undefined], ['Sin ubicación', undefined],
  ])
})
