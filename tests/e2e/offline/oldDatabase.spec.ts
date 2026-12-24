import { expect, test } from '@playwright/test'
import { createOldDatabase, OLD_DATABASE, readDatabase } from '../oldDatabase'

test('opens the places of the previous version without losing anything', async ({ page }) => {
  await createOldDatabase(page)

  await page.goto('./')

  await expect(page.getByRole('listitem')).toHaveCount(2)
  expect(await readDatabase(page)).toEqual({ ...OLD_DATABASE, ideas: [] })
})
