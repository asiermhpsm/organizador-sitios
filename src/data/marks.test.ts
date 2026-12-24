import { afterEach, expect, test, vi } from 'vitest'
import { db } from './database'
import { markCountry } from './marks'

afterEach(async () => {
  vi.useRealTimers()
  await db.delete()
  await db.open()
})

test('marks a country, and removes the mark', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: 1000 })

  await markCountry('IT', true)
  await markCountry('FR', true)
  await markCountry('IT', true)
  expect(await db.marks.toArray()).toEqual([
    { id: 'FR', state: 'visited', updatedAt: 1000 }, { id: 'IT', state: 'visited', updatedAt: 1000 },
  ])

  await markCountry('IT', false)
  await markCountry('PT', false)
  expect(await db.marks.toCollection().primaryKeys()).toEqual(['FR'])
})
