import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')
const search = (page: Page) => page.getByRole('searchbox', { name: 'Buscar en tus sitios' })

/** Saves invented places directly in the database and opens the app with them. */
async function openWith(page: Page, places: object[]): Promise<void> {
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

const PLACES = [
  { name: 'Árbol sin ubicación' },
  { name: 'Bar lejano', location: { lat: 40.5, lng: -3.7 } },
  { name: 'Cafetería', categoryId: 'cafe', location: { lat: 40.41, lng: -3.7 } },
]

test.describe('with permission', () => {
  test.use({ permissions: ['geolocation'], geolocation: { latitude: 40.413, longitude: -3.7 } })

  test('shows the nearest first and follows the user when they move', async ({ page, context }) => {
    await openWith(page, PLACES)

    await expect(title(page)).toHaveText('Cerca de ti')
    await expect(rows(page)).toHaveText([
      'CafeteríaCafé330 mPendiente', 'Bar lejanoOtros9,7 kmPendiente', 'Árbol sin ubicaciónOtrosPendiente',
    ])

    await context.setGeolocation({ latitude: 40.5, longitude: -3.7 })
    await page.reload()
    await expect(rows(page).first()).toHaveText('Bar lejanoOtros0 mPendiente')
  })

  test('saves a new place where the user is', async ({ page }) => {
    await page.goto('./')
    await button(page, 'Añadir sitio').tap()
    await page.getByLabel('Nombre').fill('Café Alfil')
    await button(page, 'Usar mi ubicación actual').tap()
    await expect(page.getByLabel('Ubicación')).toHaveValue('40.413, -3.7')
    await expect(page.getByText(/^Ubicación actual, con un margen de unos/)).toBeVisible()
    await button(page, 'Guardar').tap()

    await expect(page.getByText('Otros · a 0 m')).toBeVisible()
    await page.reload()
    await expect(rows(page)).toHaveText(['Café AlfilOtros0 mPendiente'])
  })

  test('opens Google Maps in another tab with the route and with the page of the place', async ({ page, context }) => {
    // Google is not contacted: only the address matters.
    await context.route(/google\.com/, (route) => route.fulfill({ body: 'Google Maps' }))
    await openWith(page, PLACES)
    await rows(page).first().getByRole('button').tap()

    for (const [name, path] of [
      ['Cómo llegar', 'dir/?api=1&destination=40.41%2C+-3.7'],
      ['Ver en Google Maps', 'search/?api=1&query=Cafeter%C3%ADa'],
    ]) {
      const opened = context.waitForEvent('page')
      await page.getByRole('link', { name }).tap()
      const maps = await opened
      await maps.waitForURL(`https://www.google.com/maps/${path}`)
      await maps.close()
    }
    await expect(title(page)).toHaveText('Cafetería')
  })
})

test('goes by name and says why without permission', async ({ page }) => {
  await openWith(page, PLACES)

  await expect(page.getByText('Sin permiso de ubicación, la lista va por nombre.')).toBeVisible()
  await expect(title(page)).toHaveText('Sitios')
  await expect(rows(page).first()).toContainText('Árbol')

  await button(page, 'Añadir sitio').tap()
  await button(page, 'Usar mi ubicación actual').tap()
  await expect(page.getByText('Rincones no tiene permiso para ver tu ubicación.')).toBeVisible()
})

test('searches without accents and surprises among what it finds', async ({ page }) => {
  await openWith(page, PLACES)

  await search(page).fill('cafeteria')
  await expect(rows(page)).toHaveText(['CafeteríaCaféPendiente'])
  await button(page, 'Sorpréndeme').tap()
  await expect(title(page)).toHaveText('Cafetería')

  await button(page, 'Sitios').tap()
  await search(page).fill('nada')
  await expect(page.getByText('Ningún sitio coincide con la búsqueda.')).toBeVisible()
})

test('the header and the search stay in place while the list scrolls', async ({ page }) => {
  await openWith(page, Array.from({ length: 40 }, (_, i) => ({ name: `Sitio ${String(i + 1)}` })))

  await rows(page).last().scrollIntoViewIfNeeded()

  // Rows can end in a fraction of a pixel.
  await expect(rows(page).last()).toBeInViewport({ ratio: 0.99 })
  await expect(search(page)).toBeInViewport({ ratio: 1 })
  await expect(title(page)).toBeInViewport({ ratio: 1 })
})

test.describe('with 1,000 places', () => {
  test.use({ permissions: ['geolocation'], geolocation: { latitude: 40, longitude: -3.7 } })

  test('orders and searches all of them without delay', async ({ page }) => {
    // Each place is farther than the next one.
    const places = Array.from({ length: 1000 }, (_, i) => ({
      name: `Sitio ${String(i)}`, location: { lat: 41 - i / 1000, lng: -3.7 }, tags: [i % 100 ? 'común' : 'único'],
    }))
    await openWith(page, places)
    await expect(rows(page)).toHaveCount(1000)
    await expect(rows(page).first()).toContainText('Sitio 999')
    await expect(rows(page).last()).toContainText('Sitio 0')

    // Time from writing until the screen is painted again.
    const elapsed = await search(page).evaluate(async (input: HTMLInputElement) => {
      const start = performance.now()
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, 'unico')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise((resolve) => { requestAnimationFrame(() => { setTimeout(resolve) }) })
      return performance.now() - start
    })
    test.info().annotations.push({ type: 'search time', description: `${String(Math.round(elapsed))} ms` })

    await expect(rows(page)).toHaveCount(10)
    expect(elapsed).toBeLessThan(1000)
  })
})
