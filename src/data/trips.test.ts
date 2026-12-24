import { afterEach, expect, test, vi } from 'vitest'
import { samplePlace } from '../../tests/fixtures/places'
import { FLORENCE, ROME, sampleTrip } from '../../tests/fixtures/trips'
import { db } from './database'
import { addTrip, deleteTrip, setTripPlaces, updateTrip } from './trips'

afterEach(async () => {
  vi.useRealTimers()
  await db.delete()
  await db.open()
})

test('saves a trip with its times', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: 1000 })

  const id = await addTrip({ countries: ['IT'], cities: [ROME], name: 'Viaje' })

  expect(await db.trips.toArray()).toEqual([
    { id, countries: ['IT'], cities: [ROME], name: 'Viaje', createdAt: 1000, updatedAt: 1000 },
  ])
})

test('an edition removes what is no longer written and keeps what the form does not show', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: 2000 })
  await db.trips.add(sampleTrip({ id: 'a', name: 'Viaje', dates: { start: '2025', end: '2025' }, notes: 'Volver', photos: ['1'], placeIds: ['p'] }))

  await updateTrip('a', { countries: ['IT'], cities: [FLORENCE] })

  expect(await db.trips.get('a')).toStrictEqual({
    id: 'a', countries: ['IT'], cities: [FLORENCE], notes: 'Volver', photos: ['1'], placeIds: ['p'], createdAt: 1, updatedAt: 2000,
  })
})

test('a trip that does not exist cannot be edited', async () => {
  await expect(updateTrip('none', { countries: ['IT'], cities: [] })).rejects.toThrow('Trip none does not exist')
  expect(await db.trips.count()).toBe(0)
})

test('the places added to a trip are visited, and those removed stay as they were', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: 2000 })
  await db.trips.add(sampleTrip({ id: 'a', placeIds: ['old', 'again'] }))
  await db.places.bulkAdd([
    samplePlace({ id: 'old', visited: true }),
    // It was marked as pending by hand after the trip: only those that are new in it change.
    samplePlace({ id: 'again' }),
    samplePlace({ id: 'new' }),
    samplePlace({ id: 'visited', visited: true }),
    samplePlace({ id: 'other' }),
  ])

  await setTripPlaces('a', ['again', 'new', 'visited'])

  expect(await db.trips.get('a')).toMatchObject({ placeIds: ['again', 'new', 'visited'], createdAt: 1, updatedAt: 2000 })
  const states = (await db.places.toArray()).map(({ id, visited, updatedAt }) => [id, visited, updatedAt])
  expect(states).toEqual([
    ['again', false, 1], ['new', true, 2000], ['old', true, 1], ['other', false, 1], ['visited', true, 1],
  ])

  await setTripPlaces('a', [])
  expect(await db.trips.get('a')).not.toHaveProperty('placeIds')
})

test('the places of a trip are saved whole or not at all', async () => {
  await db.places.add(samplePlace({ id: 'p' }))
  await db.trips.add(sampleTrip({ id: 'a' }))
  await expect(setTripPlaces('none', ['p'])).rejects.toThrow('Trip none does not exist')
  const fail = () => { throw new Error('Disk full') }
  db.places.hook('updating', fail)

  await expect(setTripPlaces('a', ['p'])).rejects.toThrow('Disk full')
  db.places.hook('updating').unsubscribe(fail)

  expect(await db.trips.get('a')).not.toHaveProperty('placeIds')
  expect(await db.places.get('p')).toMatchObject({ visited: false })
})

test('deletes only that trip', async () => {
  await db.trips.bulkAdd([sampleTrip({ id: 'a' }), sampleTrip({ id: 'b' })])

  await deleteTrip('a')

  expect(await db.trips.toCollection().primaryKeys()).toEqual(['b'])
})
