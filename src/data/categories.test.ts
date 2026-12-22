import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { samplePlace } from '../../tests/fixtures/places'
import { INITIAL_CATEGORIES } from '../domain/category'
import { addCategory, deleteCategory, updateCategory } from './categories'
import { db } from './database'

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: 1000 }) })

afterEach(async () => {
  vi.useRealTimers()
  await db.delete()
  await db.open()
})

const saved = async () => (await db.categories.toArray()).sort((a, b) => a.order - b.order)

test('adds categories after the others, each with its own id', async () => {
  await addCategory({ name: 'Hoteles', icon: 'bed' })
  await addCategory({ name: 'Playas', icon: 'beach' })

  const [hotels, beaches] = (await saved()).slice(-2)
  expect(hotels).toEqual({ id: hotels.id, name: 'Hoteles', icon: 'bed', order: 12 })
  expect(beaches).toEqual({ id: beaches.id, name: 'Playas', icon: 'beach', order: 13 })
  expect(hotels.id).not.toBe(beaches.id)
})

test('changes only the name and the drawing of one category', async () => {
  await updateCategory('cafe', { name: 'Cafeterías', icon: 'book' })

  expect(await saved()).toEqual(INITIAL_CATEGORIES.map((category) =>
    (category.id === 'cafe' ? { ...category, name: 'Cafeterías', icon: 'book' } : category)))
})

test('changing a category that no longer exists fails without creating it', async () => {
  await expect(updateCategory('missing', { name: 'X', icon: 'bed' })).rejects.toThrow('Category missing does not exist')
  expect(await saved()).toEqual(INITIAL_CATEGORIES)
})

test('deleting a category moves only its places to "Otros"', async () => {
  const coffee = samplePlace({ categoryId: 'cafe', notes: 'Se conserva' })
  const bar = samplePlace({ categoryId: 'bar' })
  await db.places.bulkAdd([coffee, bar])

  await deleteCategory('cafe')

  expect(await db.places.get(coffee.id)).toEqual({ ...coffee, categoryId: 'other', updatedAt: 1000 })
  expect(await db.places.get(bar.id)).toEqual(bar)
  expect(await saved()).toEqual(INITIAL_CATEGORIES.filter(({ id }) => id !== 'cafe'))
})

test('"Otros" cannot be deleted', async () => {
  await expect(deleteCategory('other')).rejects.toThrow('This category cannot be deleted')
  expect(await saved()).toEqual(INITIAL_CATEGORIES)
})

test('if deleting fails halfway, the places keep their category', async () => {
  const place = samplePlace({ categoryId: 'cafe' })
  await db.places.add(place)
  const fail = () => { throw new Error('Disk full') }
  db.categories.hook('deleting', fail)

  await expect(deleteCategory('cafe')).rejects.toThrow('Disk full')
  db.categories.hook('deleting').unsubscribe(fail)

  expect(await db.places.toArray()).toEqual([place])
  expect(await saved()).toEqual(INITIAL_CATEGORIES)
})
