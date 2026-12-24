import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { FULL_PLACE } from '../../tests/fixtures/places'
import { sampleTrip } from '../../tests/fixtures/trips'
import { db } from './database'
import { addLocations, addPlace, deletePlace, setRating, setVisited, updatePlace } from './places'

const MINIMAL = { name: 'Café Alfil', categoryId: 'cafe', tags: [], visited: false }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: 1000 })
})

afterEach(async () => {
  vi.useRealTimers()
  await db.delete()
  await db.open()
})

test('saves a new place with its own id and dates', async () => {
  const first = await addPlace(FULL_PLACE)
  const second = await addPlace(MINIMAL)

  expect(first).not.toBe(second)
  expect(await db.places.get(first)).toStrictEqual({ ...FULL_PLACE, id: first, createdAt: 1000, updatedAt: 1000 })
  expect(await db.places.get(second)).toStrictEqual({ ...MINIMAL, id: second, createdAt: 1000, updatedAt: 1000 })
})

test('editing replaces all the data, removes the emptied fields and touches nothing else', async () => {
  const id = await addPlace(FULL_PLACE)
  const other = await addPlace(FULL_PLACE)
  vi.setSystemTime(2000)

  await updatePlace(id, MINIMAL)

  expect(await db.places.get(id)).toStrictEqual({ ...MINIMAL, id, createdAt: 1000, updatedAt: 2000 })
  expect(await db.places.get(other)).toStrictEqual({ ...FULL_PLACE, id: other, createdAt: 1000, updatedAt: 1000 })
})

test('changes only whether it was visited', async () => {
  const id = await addPlace(MINIMAL)
  vi.setSystemTime(2000)

  await setVisited(id, true)

  expect(await db.places.get(id)).toStrictEqual({ ...MINIMAL, visited: true, id, createdAt: 1000, updatedAt: 2000 })
})

test('changes and removes the rating', async () => {
  const id = await addPlace(MINIMAL)
  vi.setSystemTime(2000)

  await setRating(id, 5)
  expect(await db.places.get(id)).toMatchObject({ rating: 5, updatedAt: 2000 })

  await setRating(id, undefined)
  expect(await db.places.get(id)).not.toHaveProperty('rating')
})

test('adds locations after the ones it had, and changes nothing else', async () => {
  const [a, b, c] = [1, 2, 3].map((n) => ({ lat: n, lng: n, label: String(n) }))
  const id = await addPlace(MINIMAL)
  vi.setSystemTime(2000)

  await addLocations(id, [a])
  expect(await db.places.get(id)).toStrictEqual({ ...MINIMAL, location: a, id, createdAt: 1000, updatedAt: 2000 })

  await addLocations(id, [b, c])
  expect(await db.places.get(id)).toStrictEqual({ ...MINIMAL, location: a, moreLocations: [b, c], id, createdAt: 1000, updatedAt: 2000 })
})

test('deletes only the given place', async () => {
  const id = await addPlace(MINIMAL)
  const other = await addPlace(FULL_PLACE)

  await deletePlace(id)

  expect((await db.places.toArray()).map((place) => place.id)).toEqual([other])
})

test('a deleted place disappears from its trips, and the others stay as they were', async () => {
  const [id, other] = [await addPlace(MINIMAL), await addPlace(MINIMAL)]
  const untouched = [sampleTrip({ id: 'c', placeIds: [other] }), sampleTrip({ id: 'd' })]
  await db.trips.bulkAdd([
    sampleTrip({ id: 'a', placeIds: [other, id] }), sampleTrip({ id: 'b', placeIds: [id] }), ...untouched,
  ])
  vi.setSystemTime(2000)

  await deletePlace(id)

  const [first, second, ...rest] = await db.trips.toArray()
  expect(first).toMatchObject({ placeIds: [other], updatedAt: 2000 })
  expect(second).not.toHaveProperty('placeIds')
  expect(rest).toStrictEqual(untouched)
})

test('if the trips cannot be changed, the place is not deleted', async () => {
  const id = await addPlace(MINIMAL)
  await db.trips.add(sampleTrip({ placeIds: [id] }))
  const fail = () => { throw new Error('Disk full') }
  db.trips.hook('updating', fail)

  await expect(deletePlace(id)).rejects.toThrow('Disk full')
  db.trips.hook('updating').unsubscribe(fail)

  expect(await db.places.count()).toBe(1)
  expect(await db.trips.toArray()).toMatchObject([{ placeIds: [id] }])
})

test.each([
  ['editing', () => updatePlace('missing', MINIMAL)],
  ['marking', () => setVisited('missing', true)],
  ['rating', () => setRating('missing', 3)],
  ['adding a location to', () => addLocations('missing', [{ lat: 1, lng: 1 }])],
])('%s a place that no longer exists fails without creating it', async (_action, run) => {
  await expect(run()).rejects.toThrow('Place missing does not exist')
  expect(await db.places.count()).toBe(0)
})

test('a failed edit leaves the place as it was', async () => {
  const id = await addPlace(FULL_PLACE)
  const saved = await db.places.get(id)
  const fail = () => { throw new Error('Disk full') }
  db.places.hook('updating', fail)

  await expect(updatePlace(id, MINIMAL)).rejects.toThrow('Disk full')
  db.places.hook('updating').unsubscribe(fail)

  expect(await db.places.get(id)).toEqual(saved)
})
