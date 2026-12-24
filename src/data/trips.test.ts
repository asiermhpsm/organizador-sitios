import { afterEach, expect, test, vi } from 'vitest'
import { samplePhoto } from '../../tests/fixtures/photos'
import { samplePlace } from '../../tests/fixtures/places'
import { FLORENCE, ROME, sampleTrip } from '../../tests/fixtures/trips'
import { db } from './database'
import { putPhotos } from './photos'
import { addTrip, deleteTrip, setTripPlaces, setTripRating, updateTrip } from './trips'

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
  await db.trips.add(sampleTrip({ id: 'a', name: 'Viaje', dates: { start: '2025', end: '2025' }, notes: 'Volver', rating: 3, photos: ['1'], placeIds: ['p'] }))

  await updateTrip('a', { countries: ['IT'], cities: [FLORENCE] })

  expect(await db.trips.get('a')).toStrictEqual({
    id: 'a', countries: ['IT'], cities: [FLORENCE], photos: ['1'], placeIds: ['p'], createdAt: 1, updatedAt: 2000,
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

/** Ids of all the photos and thumbnails saved. */
const savedPhotos = async () => [
  await db.photos.toCollection().primaryKeys(), await db.thumbnails.toCollection().primaryKeys(),
]

test('the cover photo is saved, changed and deleted with its trip', async () => {
  const [first, second, other] = [samplePhoto('first'), samplePhoto('second'), samplePhoto('other')]
  await putPhotos([other])
  const data = { countries: ['IT'], cities: [ROME] }

  const id = await addTrip(data, { ids: ['first'], added: [first] })
  expect(await db.trips.get(id)).toMatchObject({ photos: ['first'] })
  expect(await savedPhotos()).toEqual([['first', 'other'], ['first', 'other']])

  await updateTrip(id, data)
  expect(await db.trips.get(id)).toMatchObject({ photos: ['first'] })
  await updateTrip(id, data, { ids: ['second'], added: [second] })
  expect(await db.trips.get(id)).toMatchObject({ photos: ['second'] })
  expect(await savedPhotos()).toEqual([['other', 'second'], ['other', 'second']])

  await updateTrip(id, data, { ids: [], added: [] })
  expect(await db.trips.get(id)).not.toHaveProperty('photos')
  await updateTrip(id, data, { ids: ['first'], added: [first] })
  await deleteTrip(id)
  expect(await savedPhotos()).toEqual([['other'], ['other']])
  expect(await db.trips.count()).toBe(0)
})

test('if the photo cannot be saved, neither is the trip', async () => {
  const data = { countries: ['IT'], cities: [ROME] }
  const change = { ids: ['a'], added: [samplePhoto('a')] }
  await db.trips.add(sampleTrip({ id: 'saved', name: 'Antes' }))
  vi.spyOn(db.thumbnails, 'bulkPut').mockRejectedValue(new Error('Disk full'))

  await expect(addTrip(data, change)).rejects.toThrow('Disk full')
  await expect(updateTrip('saved', data, change)).rejects.toThrow('Disk full')

  expect((await db.trips.toArray()).map(({ id, name }) => [id, name])).toEqual([['saved', 'Antes']])
  expect(await savedPhotos()).toEqual([[], []])
})

test('the rating is changed and removed without touching the rest', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: 3000 })
  const trip = sampleTrip({ id: 'a', name: 'Puente', notes: 'Volver' })
  await db.trips.add(trip)

  await setTripRating('a', 4)
  expect(await db.trips.get('a')).toStrictEqual({ ...trip, rating: 4, updatedAt: 3000 })
  await setTripRating('a', undefined)
  expect(await db.trips.get('a')).toStrictEqual({ ...trip, updatedAt: 3000 })
  await expect(setTripRating('none', 1)).rejects.toThrow('Trip none does not exist')
})
