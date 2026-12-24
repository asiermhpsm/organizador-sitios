import { afterEach, expect, test, vi } from 'vitest'
import { FLORENCE, ROME, sampleTrip } from '../../tests/fixtures/trips'
import { db } from './database'
import { addTrip, deleteTrip, updateTrip } from './trips'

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
  await db.trips.add(sampleTrip({ id: 'a', name: 'Viaje', dates: { start: '2025', end: '2025' }, notes: 'Volver', photos: ['1'] }))

  await updateTrip('a', { countries: ['IT'], cities: [FLORENCE] })

  expect(await db.trips.get('a')).toStrictEqual({
    id: 'a', countries: ['IT'], cities: [FLORENCE], notes: 'Volver', photos: ['1'], createdAt: 1, updatedAt: 2000,
  })
})

test('a trip that does not exist cannot be edited', async () => {
  await expect(updateTrip('none', { countries: ['IT'], cities: [] })).rejects.toThrow('Trip none does not exist')
  expect(await db.trips.count()).toBe(0)
})

test('deletes only that trip', async () => {
  await db.trips.bulkAdd([sampleTrip({ id: 'a' }), sampleTrip({ id: 'b' })])

  await deleteTrip('a')

  expect(await db.trips.toCollection().primaryKeys()).toEqual(['b'])
})
