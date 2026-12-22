import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })

/** Adds a place with only its name and returns to the list. */
async function addPlace(page: Page, name: string): Promise<void> {
  await button(page, 'Añadir sitio').tap()
  await page.getByLabel('Nombre').fill(name)
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText(name)
  await button(page, 'Sitios').tap()
}

test('a place with only its name survives closing the app', async ({ page, context }) => {
  await page.goto('./')
  await addPlace(page, 'Café Alfil')
  await page.close()

  const reopened = await context.newPage()
  await reopened.goto('./')

  await expect(reopened.getByRole('listitem')).toHaveText(['Café AlfilOtrosPendiente'])
})

test('a place with every field can be added, read, edited and deleted', async ({ page }) => {
  await page.goto('./')
  await button(page, 'Añadir sitio').tap()
  await page.getByLabel('Nombre').fill('Senda del Hayedo')
  await button(page, 'Ruta').tap()
  await page.getByLabel('Ubicación').fill('40.41, -3.70')
  await button(page, 'Más detalles').tap()
  await page.getByLabel('Distancia de la ruta (km)').fill('9,5')
  await button(page, 'Moderada').tap()
  await button(page, '€€').tap()
  await button(page, '4 de 5').tap()
  await button(page, 'Exterior').tap()
  await page.getByRole('group', { name: '¿Hay que reservar?' }).getByRole('button', { name: 'No' }).tap()
  await page.getByLabel('Etiquetas').fill('otoño')
  await button(page, 'Añadir').tap()
  await page.getByLabel('Etiquetas').fill('hayas')
  await page.getByLabel('Etiquetas').press('Enter')
  await page.getByLabel('Web').fill('senda.example')
  await page.getByLabel('Desde').fill('2026-10-01')
  await page.getByLabel('Hasta').fill('2026-11-30')
  await page.getByLabel('Se repite cada año').check()
  await page.getByLabel('Notas').fill('Llevar agua')
  await button(page, 'Guardar').tap()

  await expect(title(page)).toHaveText('Senda del Hayedo')
  await page.reload()
  await page.getByRole('listitem').getByRole('button').tap()
  await expect(page.locator('dl > div')).toHaveText([
    'Precio€€', 'Distancia de la ruta9,5 km', 'DificultadModerada', 'AmbienteExterior', 'Hay que reservarNo',
    'FechasDel 1 de octubre al 30 de noviembre, cada año', 'Etiquetasotoño, hayas',
  ])
  await expect(button(page, '4 de 5')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('link', { name: 'Web' })).toHaveAttribute('href', 'https://senda.example/')
  await expect(page.getByText('Llevar agua')).toBeVisible()

  await button(page, 'Editar').tap()
  await page.getByLabel('Nombre').fill('Senda corta')
  await button(page, 'Quitar etiqueta otoño').tap()
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Senda corta')
  await expect(page.locator('dl > div').last()).toHaveText('Etiquetashayas')

  await button(page, 'Editar').tap()
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Borrar sitio').tap()
  await expect(page.getByText('Todavía no hay sitios.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Todavía no hay sitios.')).toBeVisible()
})

test('the state and the rating changed from the details are kept', async ({ page }) => {
  await page.goto('./')
  await addPlace(page, 'Bar')
  await page.getByRole('listitem').getByRole('button').tap()

  await button(page, 'Visitado').tap()
  await button(page, '5 de 5').tap()
  await expect(button(page, '5 de 5')).toHaveAttribute('aria-pressed', 'true')
  await page.reload()

  await expect(page.getByRole('listitem')).toHaveText('BarOtros · ★ 5Visitado')
})

test('a long name and a full form fit the screen', async ({ page }) => {
  await page.goto('./')
  await addPlace(page, `Restaurante ${'larguísimo'.repeat(12)}`)
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth
    + [...document.querySelectorAll('main')].reduce((sum, main) => sum + main.scrollWidth - main.clientWidth, 0))
  expect(await overflow()).toBe(0)

  await page.getByRole('listitem').getByRole('button').tap()
  expect(await overflow()).toBe(0)

  await button(page, 'Editar').tap()
  await page.getByLabel('Hasta').fill('2026-11-30')
  expect(await overflow()).toBe(0)
  await button(page, 'Borrar sitio').scrollIntoViewIfNeeded()
  await expect(button(page, 'Borrar sitio')).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Guardar')).toBeInViewport({ ratio: 1 })
})
