import { nextCategoryOrder, OTHER_CATEGORY_ID, type Category } from '../domain/category'
import { db } from './database'

/** What the user chooses about a category. */
export type CategoryData = Pick<Category, 'name' | 'icon'>

/** Saves a new category after the others. */
export async function addCategory(data: CategoryData): Promise<void> {
  await db.transaction('rw', db.categories, async () => {
    const order = nextCategoryOrder(await db.categories.toArray())
    await db.categories.add({ ...data, id: crypto.randomUUID(), order })
  })
}

/** Changes the name and the drawing of a category. */
export async function updateCategory(id: string, data: CategoryData): Promise<void> {
  const updated = await db.categories.update(id, data)
  if (!updated) throw new Error(`Category ${id} does not exist`)
}

/** Deletes a category and moves its places to "Otros". */
export async function deleteCategory(id: string): Promise<void> {
  if (id === OTHER_CATEGORY_ID) throw new Error('This category cannot be deleted')
  await db.transaction('rw', db.places, db.categories, async () => {
    await db.places
      .filter(({ categoryId }) => categoryId === id)
      .modify({ categoryId: OTHER_CATEGORY_ID, updatedAt: Date.now() })
    await db.categories.delete(id)
  })
}
