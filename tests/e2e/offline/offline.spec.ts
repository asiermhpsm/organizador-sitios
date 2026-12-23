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

test('saves a place without connection', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Añadir sitio' }).click()
  await page.getByLabel('Nombre').fill('Café Alfil')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Café Alfil')
  await page.reload()

  await expect(page.getByRole('listitem')).toHaveText(['Café AlfilOtrosPendiente'])
})

test('explains that searching by name needs a connection, and saves the place anyway', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Añadir sitio' }).click()
  await page.getByLabel('Nombre').fill('Café Alfil')
  await page.getByRole('button', { name: 'Buscar por nombre' }).click()
  await page.getByRole('button', { name: 'Buscar' }).click()
  await expect(page.getByText('Para buscar hace falta conexión.')).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await page.getByRole('button', { name: 'Guardar' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Café Alfil')
})

test('knows where the user is, searches and filters without connection', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 40.413, longitude: -3.7 })
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Añadir sitio' }).click()
  await page.getByLabel('Nombre').fill('Café Alfil')
  await page.getByLabel('Ubicación').fill('40.41, -3.70')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: 'Sitios' }).click()
  await page.getByRole('searchbox').fill('cafe')

  await expect(page.getByRole('listitem')).toHaveText(['Café AlfilOtros330 mPendiente'])
  await page.getByRole('button', { name: 'Filtros' }).click()
  await page.getByRole('button', { name: 'Visitados' }).click()
  await expect(page.getByRole('button', { name: 'Ver 0 sitios' })).toBeVisible()
})

test('creates and restores a copy without connection', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Añadir sitio' }).click()
  await page.getByLabel('Nombre').fill('Café Alfil')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: 'Sitios' }).click()
  await page.getByRole('button', { name: 'Ajustes' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Crear una copia' }).click(),
  ])

  await page.getByLabel('Archivo de la copia').setInputFiles(await download.path())
  page.once('dialog', (dialog) => { void dialog.accept() })
  await page.getByRole('button', { name: 'Reemplazar todo' }).click()
  await expect(page.getByText('Copia restaurada.')).toBeVisible()
  await page.reload()

  await expect(page.getByRole('listitem')).toHaveText(['Café AlfilOtrosPendiente'])
})
