import { expect, test } from 'vitest'
import { findCategory, INITIAL_CATEGORIES, OTHER_CATEGORY_ID } from './category'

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
