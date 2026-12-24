import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { FULL_IDEA } from '../../tests/fixtures/ideas'
import { db } from './database'
import { addIdea, deleteIdea, setBought, updateIdea } from './ideas'

const MINIMAL = { name: 'Dado', recipients: [], occasions: [], bought: false }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: 1000 })
})

afterEach(async () => {
  vi.useRealTimers()
  await db.delete()
  await db.open()
})

test('saves a new idea with its own id and dates', async () => {
  const first = await addIdea(FULL_IDEA)
  const second = await addIdea(MINIMAL)

  expect(first).not.toBe(second)
  expect(await db.ideas.get(first)).toStrictEqual({ ...FULL_IDEA, id: first, createdAt: 1000, updatedAt: 1000 })
  expect(await db.ideas.get(second)).toStrictEqual({ ...MINIMAL, id: second, createdAt: 1000, updatedAt: 1000 })
})

test('editing replaces all the data, removes the emptied fields and touches nothing else', async () => {
  const id = await addIdea(FULL_IDEA)
  const other = await addIdea(FULL_IDEA)
  vi.setSystemTime(2000)

  await updateIdea(id, MINIMAL)

  expect(await db.ideas.get(id)).toStrictEqual({ ...MINIMAL, id, createdAt: 1000, updatedAt: 2000 })
  expect(await db.ideas.get(other)).toStrictEqual({ ...FULL_IDEA, id: other, createdAt: 1000, updatedAt: 1000 })
})

test('changes only whether it is bought', async () => {
  const id = await addIdea(MINIMAL)
  vi.setSystemTime(2000)

  await setBought(id, true)

  expect(await db.ideas.get(id)).toStrictEqual({ ...MINIMAL, bought: true, id, createdAt: 1000, updatedAt: 2000 })
})

test('deletes only the given idea', async () => {
  const id = await addIdea(MINIMAL)
  const other = await addIdea(FULL_IDEA)

  await deleteIdea(id)

  expect((await db.ideas.toArray()).map((idea) => idea.id)).toEqual([other])
})

test.each([
  ['editing', () => updateIdea('missing', MINIMAL)],
  ['marking', () => setBought('missing', true)],
])('%s an idea that no longer exists fails without creating it', async (_action, run) => {
  await expect(run()).rejects.toThrow('Idea missing does not exist')
  expect(await db.ideas.count()).toBe(0)
})

test('a failed edit leaves the idea as it was', async () => {
  const id = await addIdea(FULL_IDEA)
  const saved = await db.ideas.get(id)
  const fail = () => { throw new Error('Disk full') }
  db.ideas.hook('updating', fail)

  await expect(updateIdea(id, MINIMAL)).rejects.toThrow('Disk full')
  db.ideas.hook('updating').unsubscribe(fail)

  expect(await db.ideas.get(id)).toEqual(saved)
})
