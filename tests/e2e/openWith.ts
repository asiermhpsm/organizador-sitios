import { expect, type Page } from '@playwright/test'

/** Saves invented places, ideas, trips and marks directly in the database and opens the app with them. */
export async function openWith(
  page: Page, places: object[], ideas: object[] = [], trips: object[] = [], marks: object[] = [],
): Promise<void> {
  await page.goto('./')
  await expect(page.getByText('Todavía no hay sitios.')).toBeVisible()
  await saveDirectly(page, places, ideas, trips, marks)
}

/** Adds invented places, ideas, trips and marks to those of the app that is open, and opens it again. */
export async function saveDirectly(
  page: Page, places: object[], ideas: object[], trips: object[] = [], marks: object[] = [],
): Promise<void> {
  await page.evaluate((saved) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('rincones')
    request.onerror = () => { reject(new Error('The database did not open')) }
    request.onsuccess = () => {
      const transaction = request.result.transaction(['places', 'ideas', 'trips', 'marks'], 'readwrite')
      saved.places.forEach((place, i) => {
        transaction.objectStore('places').add({
          id: String(i), categoryId: 'other', tags: [], visited: false, createdAt: 1, updatedAt: 1, ...place,
        })
      })
      saved.ideas.forEach((idea, i) => {
        transaction.objectStore('ideas').add({
          id: `idea-${String(i)}`, recipients: [], occasions: [], bought: false, createdAt: 1000 - i, updatedAt: 1, ...idea,
        })
      })
      saved.trips.forEach((trip, i) => {
        transaction.objectStore('trips').add({ id: `trip-${String(i)}`, cities: [], createdAt: 1000 - i, updatedAt: 1, ...trip })
      })
      saved.marks.forEach((mark) => { transaction.objectStore('marks').add({ updatedAt: 1, ...mark }) })
      transaction.oncomplete = () => {
        request.result.close()
        resolve()
      }
    }
  }), { places, ideas, trips, marks })
  await page.reload()
}
