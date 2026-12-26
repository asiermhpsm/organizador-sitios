import { expect, test } from 'vitest'
import {
  findCategory, findCategoryByName, INITIAL_CATEGORIES, nextCategoryOrder, OTHER_CATEGORY_ID, quickCategories, sortCategories,
} from './category'

test('starts with the agreed categories, in order', () => {
  expect(INITIAL_CATEGORIES.map(({ name }) => name)).toEqual([
    'Restaurante', 'Bar', 'Café', 'Pastelería', 'Tienda', 'Mercadillo', 'Cultura', 'Naturaleza',
    'Ruta', 'Deporte y ocio', 'Evento temporal', 'Otros',
  ])
  expect(INITIAL_CATEGORIES.map(({ order }) => order)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
})

test('never changes the ids and icons saved in the phone', () => {
  const names = [
    'restaurant', 'bar', 'cafe', 'bakery', 'shop', 'market', 'culture', 'nature', 'route', 'leisure', 'event', 'other',
  ]
  expect(INITIAL_CATEGORIES.map(({ id }) => id)).toEqual(names)
  expect(INITIAL_CATEGORIES.map(({ icon }) => icon)).toEqual(names)
})

test('finds a category by id', () => {
  expect(findCategory(INITIAL_CATEGORIES, 'cafe').name).toBe('Café')
})

test('uses the saved "Otros" when the category does not exist', () => {
  const renamed = [
    { id: 'cafe', name: 'Café', icon: 'cafe', order: 0 },
    { id: OTHER_CATEGORY_ID, name: 'Varios', icon: 'other', order: 1 },
  ]

  expect(findCategory(renamed, 'deleted').name).toBe('Varios')
})

test('uses "Otros" even without saved categories', () => {
  expect(findCategory([], 'cafe')).toMatchObject({ id: OTHER_CATEGORY_ID, name: 'Otros' })
})

test('shows the categories in their order, with "Otros" always the last', () => {
  const categories = [
    { id: 'new', name: 'Nueva', icon: 'bed', order: 12 },
    { id: OTHER_CATEGORY_ID, name: 'Otros', icon: 'other', order: 11 },
    { id: 'first', name: 'Primera', icon: 'bed', order: 0 },
  ]

  expect(sortCategories(categories).map(({ id }) => id)).toEqual(['first', 'new', 'other'])
  expect(categories[0].id).toBe('new')
})

test('gives a new category the order after the highest', () => {
  expect(nextCategoryOrder([])).toBe(0)
  expect(nextCategoryOrder([{ ...INITIAL_CATEGORIES[0], order: 7 }, { ...INITIAL_CATEGORIES[1], order: 3 }])).toBe(8)
})

test('finds a category by its name, whatever its capitals and accents', () => {
  expect(findCategoryByName(INITIAL_CATEGORIES, ' CAFE ')?.id).toBe('cafe')
  expect(findCategoryByName(INITIAL_CATEGORIES, 'Caf')).toBeUndefined()
})

test('the categories at sight are one in particular and the most used ones', () => {
  const quick = (used: string[], first?: string) => quickCategories(INITIAL_CATEGORIES, used, first).map(({ id }) => id)

  // Without places, the first ones.
  expect(quick([])).toEqual(['restaurant', 'bar', 'cafe'])
  expect(quick(['nature', 'shop', 'nature', 'deleted'])).toEqual(['nature', 'shop', 'restaurant'])
  expect(quick(['nature', 'shop', 'nature'], 'cafe')).toEqual(['cafe', 'nature', 'shop'])
  expect(quick(['nature', 'nature'], 'nature')).toEqual(['nature', 'restaurant', 'bar'])
  // "Otros" is only at sight if it is the chosen one.
  expect(quick(['other', 'other'])).toEqual(['restaurant', 'bar', 'cafe'])
  expect(quick([], 'other')).toEqual(['other', 'restaurant', 'bar'])
  expect(quickCategories(INITIAL_CATEGORIES.slice(0, 2), [])).toHaveLength(2)
})
