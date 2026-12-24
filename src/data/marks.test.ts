import { afterEach, expect, test, vi } from 'vitest'
import { db } from './database'
import { setMark } from './marks'

afterEach(async () => {
  vi.useRealTimers()
  await db.delete()
  await db.open()
})

test('marks a country, and removes the mark', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: 1000 })

  await setMark('IT', 'visited')
  await setMark('FR', 'visited')
  await setMark('IT', 'visited')
  expect(await db.marks.toArray()).toEqual([
    { id: 'FR', state: 'visited', updatedAt: 1000 }, { id: 'IT', state: 'visited', updatedAt: 1000 },
  ])

  // The same country cannot be both things.
  await setMark('FR', 'wanted')
  await setMark('ES-M', 'visited')
  expect((await db.marks.toArray()).map(({ id, state }) => [id, state])).toEqual([['ES-M', 'visited'], ['FR', 'wanted'], ['IT', 'visited']])

  await setMark('ES-M')
  await setMark('IT')
  await setMark('PT')
  expect(await db.marks.toCollection().primaryKeys()).toEqual(['FR'])
})
