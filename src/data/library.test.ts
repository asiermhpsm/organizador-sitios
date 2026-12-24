import { afterEach, beforeEach, expect, test } from 'vitest'
import { sampleIdea } from '../../tests/fixtures/ideas'
import { samplePlace } from '../../tests/fixtures/places'
import { INITIAL_CATEGORIES } from '../domain/category'
import type { Library } from '../domain/library'
import { db } from './database'
import { restoreLibrary } from './library'

const MINE = samplePlace({ id: 'a-mine', name: 'Mío' })
const OLD = samplePlace({ id: 'b-shared', name: 'Antiguo', updatedAt: 1 })
const NEW = samplePlace({ id: 'b-shared', name: 'Nuevo', updatedAt: 2 })
const COPIED = samplePlace({ id: 'c-copied', name: 'Copiado', categoryId: 'hotel' })
const MY_IDEA = sampleIdea({ id: 'a-mine', name: 'Mía' })
const OLD_IDEA = sampleIdea({ id: 'b-shared', name: 'Antigua', updatedAt: 1 })
const NEW_IDEA = sampleIdea({ id: 'b-shared', name: 'Nueva', updatedAt: 2 })
const HOTEL = { id: 'hotel', name: 'Hoteles', icon: 'bed', order: 0 }
const COPY: Library = {
  places: [NEW, COPIED], ideas: [NEW_IDEA], categories: [HOTEL, INITIAL_CATEGORIES[11]],
}

const saved = async (): Promise<Library> => ({
  places: await db.places.toArray(),
  ideas: await db.ideas.toArray(),
  categories: (await db.categories.toArray()).sort((a, b) => a.order - b.order),
})

beforeEach(async () => {
  await db.places.bulkAdd([MINE, OLD])
  await db.ideas.bulkAdd([MY_IDEA, OLD_IDEA])
})

afterEach(async () => {
  await db.delete()
  await db.open()
})

test('replacing leaves only the copy', async () => {
  await restoreLibrary(COPY, 'replace')

  expect(await saved()).toEqual(COPY)
})

test('merging joins the copy with the current data', async () => {
  await restoreLibrary(COPY, 'merge')

  expect(await saved()).toEqual({
    places: [MINE, NEW, COPIED],
    ideas: [MY_IDEA, NEW_IDEA],
    categories: [...INITIAL_CATEGORIES, { ...HOTEL, order: 12 }],
  })
})

test.each(['replace', 'merge'] as const)('if %s fails at the last step, nothing changes', async (mode) => {
  const before = await saved()
  const fail = () => { throw new Error('Disk full') }
  db.categories.hook('creating', fail)

  await expect(restoreLibrary(COPY, mode)).rejects.toThrow('Disk full')
  db.categories.hook('creating').unsubscribe(fail)

  expect(await saved()).toEqual(before)
})
