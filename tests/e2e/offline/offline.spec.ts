import { expect, test } from '@playwright/test'

test('opens and works without connection after the first visit', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)

  const response = await page.reload()

  expect(response?.fromServiceWorker()).toBe(true)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sitios')
  await page.getByRole('button', { name: 'Ajustes' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ajustes')
})

test('opens from the home screen without connection', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.close()
  await context.setOffline(true)

  const reopened = await context.newPage()
  await reopened.goto('./')

  await expect(reopened.getByRole('heading', { level: 1 })).toHaveText('Sitios')
})
