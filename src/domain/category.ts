import { normalizeText } from './text'

/** Main classification of a place. */
export interface Category {
  id: string
  name: string
  icon: string
  order: number
}

/** Category of the places without a chosen one. It always exists. */
export const OTHER_CATEGORY_ID = 'other'

/** Category whose places have a type of cuisine. */
export const CUISINE_CATEGORY_ID = 'restaurant'

/** Category whose places have a distance and a difficulty. */
export const ROUTE_CATEGORY_ID = 'route'

const OTHER_CATEGORY: Category = { id: OTHER_CATEGORY_ID, name: 'Otros', icon: 'other', order: 11 }

/** Categories of a new installation. */
export const INITIAL_CATEGORIES: Category[] = [
  { id: CUISINE_CATEGORY_ID, name: 'Restaurante', icon: 'restaurant', order: 0 },
  { id: 'bar', name: 'Bar', icon: 'bar', order: 1 },
  { id: 'cafe', name: 'Café', icon: 'cafe', order: 2 },
  { id: 'bakery', name: 'Pastelería', icon: 'bakery', order: 3 },
  { id: 'shop', name: 'Tienda', icon: 'shop', order: 4 },
  { id: 'market', name: 'Mercadillo', icon: 'market', order: 5 },
  { id: 'culture', name: 'Cultura', icon: 'culture', order: 6 },
  { id: 'nature', name: 'Naturaleza', icon: 'nature', order: 7 },
  { id: ROUTE_CATEGORY_ID, name: 'Ruta', icon: 'route', order: 8 },
  { id: 'leisure', name: 'Deporte y ocio', icon: 'leisure', order: 9 },
  { id: 'event', name: 'Evento temporal', icon: 'event', order: 10 },
  OTHER_CATEGORY,
]

/** Returns the category with that id, or "Otros" when it does not exist. */
export function findCategory(categories: Category[], id: string): Category {
  return (
    categories.find((category) => category.id === id) ??
    categories.find((category) => category.id === OTHER_CATEGORY_ID) ??
    OTHER_CATEGORY
  )
}

/** Returns the categories in the order they are shown: "Otros" is always the last one. */
export function sortCategories(categories: Category[]): Category[] {
  const position = ({ id, order }: Category) => (id === OTHER_CATEGORY_ID ? Infinity : order)
  return [...categories].sort((a, b) => position(a) - position(b))
}

/** Categories at sight in the form of a place. */
const QUICK_CATEGORIES = 3

/**
 * Returns the few categories that are at sight in the form of a place: one in particular and the most used ones.
 * @param used Category of each saved place.
 */
export function quickCategories(categories: Category[], used: string[], first?: string): Category[] {
  const uses = ({ id }: Category) => (
    id === first ? Infinity : id === OTHER_CATEGORY_ID ? -1 : used.filter((other) => other === id).length
  )
  // Two of them with the same uses keep their order.
  return categories
    .map((category) => ({ category, times: uses(category) }))
    .sort((a, b) => b.times - a.times)
    .slice(0, QUICK_CATEGORIES)
    .map(({ category }) => category)
}

/** Returns the order of a category added after these. */
export function nextCategoryOrder(categories: Category[]): number {
  return Math.max(-1, ...categories.map(({ order }) => order)) + 1
}

/** Returns the category with that name, even if it is written with other capitals or accents. */
export function findCategoryByName(categories: Category[], name: string): Category | undefined {
  return categories.find((category) => normalizeText(category.name) === normalizeText(name))
}
