import { expect, type Page } from '@playwright/test'

/** Saves invented places directly in the database and opens the app with them. */
export async function openWith(page: Page, places: object[]): Promise<void> {
  await page.goto('./')
  await expect(page.getByText('Todavía no hay sitios.')).toBeVisible()
  await page.evaluate((all) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('rincones')
    request.onerror = () => { reject(new Error('The database did not open')) }
    request.onsuccess = () => {
      const transaction = request.result.transaction('places', 'readwrite')
      all.forEach((place, i) => {
        transaction.objectStore('places').add({
          id: String(i), categoryId: 'other', tags: [], visited: false, createdAt: 1, updatedAt: 1, ...place,
        })
      })
      transaction.oncomplete = () => {
        request.result.close()
        resolve()
      }
    }
  }), places)
  await page.reload()
}
