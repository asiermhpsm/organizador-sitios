import { expect, type Page } from '@playwright/test'

/** The box where a location is searched, by its name, its Plus Code or its coordinates. */
export const searchBox = (page: Page) => page.getByLabel('Nombre o Plus Code')

/** What the form says of the only location of a place. */
export const locationOf = (page: Page) => page.getByRole('region', { name: 'Ubicación', exact: true })

/** What the form says of the shop of an idea. */
export const shopOf = (page: Page) => page.getByRole('region', { name: 'Tienda', exact: true })

/** Searches this text in the box. */
export async function searchLocation(page: Page, text: string): Promise<void> {
  await searchBox(page).fill(text)
  await searchBox(page).press('Enter')
}

/** Starts a new place without looking for it, only with its name. */
export async function writeByHand(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Añadir sitio' }).click()
  await page.getByRole('button', { name: /^Escribirlo a mano/ }).click()
  await page.getByLabel('Nombre').fill(name)
}

/** Leaves with the gesture a new place that was started by hand, which has a step behind. */
export async function leaveNewPlace(page: Page): Promise<void> {
  await page.evaluate(() => { history.back() })
  await expect(searchBox(page)).toBeVisible()
  await page.evaluate(() => { history.back() })
}

/** Starts a new place with these coordinates or Plus Code, and this name. */
export async function writeWithLocation(page: Page, location: string, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Añadir sitio' }).click()
  await searchLocation(page, location)
  await expect(locationOf(page)).toBeVisible()
  await page.getByLabel('Nombre').fill(name)
}
