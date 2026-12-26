import { expect, test } from 'vitest'
import { INITIAL_CATEGORIES, type Category } from './category'
import { describeKind, suggestCategory } from './foundKind'

test.each([
  ['amenity cafe', 'Café', 'cafe', 'cafe'],
  ['amenity restaurant', 'Restaurante', 'restaurant', 'restaurant'],
  ['shop books', 'Librería', 'book', 'shop'],
  ['tourism viewpoint', 'Mirador', 'binoculars', 'nature'],
  ['waterway waterfall', 'Cascada', 'nature', 'nature'],
  // Values that are not in the list, with a key that is.
  ['shop hairdresser', 'Tienda', 'shop', 'shop'],
  ['historic aqueduct', 'Lugar histórico', 'monument', 'culture'],
  // Something that no category describes.
  ['tourism hotel', 'Hotel', 'bed', undefined],
  ['highway residential', 'Calle', undefined, undefined],
  ['amenity bank', 'Otro lugar', undefined, undefined],
  ['', 'Otro lugar', undefined, undefined],
  ['constructor', 'Otro lugar', undefined, undefined],
])('describes "%s"', (tag, label, icon, categoryId) => {
  expect(describeKind({ tag })).toEqual({ label, icon, categoryId })
  expect(suggestCategory({ tag }, INITIAL_CATEGORIES)).toBe(categoryId)
})

test('a town is a town, whatever its tag is', () => {
  expect(describeKind({ tag: 'boundary administrative', isTown: true })).toEqual({ label: 'Ciudad o pueblo' })
  expect(suggestCategory({ tag: 'place village', isTown: true }, INITIAL_CATEGORIES)).toBeUndefined()
  expect(describeKind({}).label).toBe('Otro lugar')
})

test('only suggests a category that exists, and prefers the one that the user has called like that', () => {
  const without = INITIAL_CATEGORIES.filter(({ id }) => id !== 'cafe')
  const own: Category = { id: 'mine', name: 'LIBRERIA', icon: 'book', order: 20 }
  const again: Category = { id: 'new-cafe', name: 'Cafe', icon: 'cafe', order: 21 }

  expect(suggestCategory({ tag: 'amenity cafe' }, without)).toBeUndefined()
  expect(suggestCategory({ tag: 'amenity cafe' }, [...without, again])).toBe('new-cafe')
  expect(suggestCategory({ tag: 'shop books' }, [...INITIAL_CATEGORIES, own])).toBe('mine')
  // A category with another name is still the same one.
  const renamed = INITIAL_CATEGORIES.map((category) => (category.id === 'cafe' ? { ...category, name: 'Cafeterías' } : category))
  expect(suggestCategory({ tag: 'amenity cafe' }, renamed)).toBe('cafe')
})
