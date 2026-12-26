import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '../test'
import { fakeMap } from '../fakeMap'
import { searchLocation, writeByHand, writeWithLocation } from '../newPlace'
import { openWith } from '../openWith'

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')
const warning = (page: Page) => page.getByRole('main').getByRole('status')
const ways = (page: Page) => page.getByRole('link', { name: /^Cómo llegar a / })

const LUNA = {
  id: 'luna', name: 'Café Luna', categoryId: 'cafe', location: { lat: 40.41, lng: -3.7, label: 'Sol' },
  moreLocations: [{ lat: 40.3, lng: -3.7 }, { lat: 40.5, lng: -3.7, label: 'Norte' }],
}
const BAR = { id: 'bar', name: 'Bar Torre', categoryId: 'bar', location: { lat: 40.42, lng: -3.7 } }

test.use({ permissions: ['geolocation'], geolocation: { latitude: 40.413, longitude: -3.7 } })

test('a place with three locations is added, seen everywhere and changed', async ({ page, context }) => {
  await fakeMap(page)
  await page.goto('./')
  await writeWithLocation(page, '40.41, -3.7', 'Café Luna')
  await button(page, 'Cambiar la ubicación').tap()
  await page.getByLabel('Zona o dirección').fill('Sol')
  await button(page, 'Atrás').tap()
  await button(page, 'Más detalles').tap()
  await button(page, 'Añadir otra ubicación').tap()
  await expect(page.getByLabel('Nombre o Plus Code')).toHaveValue('Café Luna')
  await searchLocation(page, '40.3, -3.7')
  await button(page, 'Añadir otra ubicación').tap()
  await searchLocation(page, '40.5, -3.7')
  await button(page, 'Cambiar 40.5, -3.7').tap()
  await page.getByLabel('Zona o dirección').fill('Norte')
  await button(page, 'Atrás').tap()
  await button(page, 'Guardar').tap()

  await expect(page.getByText('Otros · a 330 m')).toBeVisible()
  await expect(ways(page)).toHaveText(['Sol 330 m', 'Norte 9,7 km', '40.3, -3.7 13 km'])

  // Only once in the list, also after opening the app again.
  await page.reload()
  await expect(rows(page)).toHaveText(['Café LunaOtros · 3 ubicaciones330 mPendiente'])

  // Another location becomes the nearest one.
  await context.setGeolocation({ latitude: 40.497, longitude: -3.7 })
  await page.reload()
  await expect(title(page)).toHaveText('Cerca de ti')
  await rows(page).getByRole('button').tap()
  await expect(ways(page)).toHaveText(['Norte 330 m', 'Sol 9,7 km', '40.3, -3.7 22 km'])
  await expect(page.getByRole('link', { name: 'Cómo llegar', exact: true })).toHaveAttribute('href', /destination=40\.5%2C/)
  await button(page, 'Sitios').tap()

  // The map opens in the nearest one. There is a circle in each, whose card says which one it is.
  await button(page, 'Mapa').tap()
  await expect(button(page, 'Café Luna, Norte, Otros, pendiente')).toBeInViewport({ ratio: 1 })
  await page.getByRole('region', { name: 'Mapa' }).focus()
  const sol = button(page, 'Café Luna, Sol, Otros, pendiente')
  // A key pressed before the map stops zooms out less than a whole step, so they are not counted.
  await expect(async () => {
    await page.keyboard.press('-')
    await expect(sol).toBeInViewport({ ratio: 1, timeout: 400 })
  }).toPass()
  await expect(button(page, /^Café Luna, .*, Otros, pendiente$/)).toHaveCount(3)
  await sol.tap()
  await expect(rows(page)).toHaveText(['Café LunaSolOtros9,7 kmPendiente'])
  await rows(page).getByRole('button').tap()
  await expect(ways(page)).toHaveCount(3)

  // The first one is removed, and the others stay.
  await button(page, 'Editar').tap()
  await button(page, 'Cambiar Sol 40.41, -3.7').tap()
  await button(page, 'Quitar esta ubicación').tap()
  await button(page, 'Cambiar 40.3, -3.7').tap()
  await page.getByLabel('Zona o dirección').fill('Sur')
  await button(page, 'Atrás').tap()
  await button(page, 'Guardar').tap()
  await expect(ways(page)).toHaveText(['Norte 330 m', 'Sur 22 km'])
  await page.reload()
  await expect(rows(page)).toHaveText(['Café LunaOtros · 2 ubicaciones330 mPendiente'])
})

test('another branch is added to the saved place from the warning', async ({ page }) => {
  await openWith(page, [{ ...LUNA, moreLocations: undefined, rating: 4 }, BAR])
  await writeByHand(page, 'cafe luna')
  await expect(warning(page)).toHaveText('Ya tienes un sitio parecido')
  await button(page, 'Añadir ubicación').tap()
  await searchLocation(page, '40.5, -3.7')
  await button(page, 'Cambiar la ubicación').tap()
  await page.getByLabel('Zona o dirección').fill('Norte')
  await button(page, 'Atrás').tap()

  await button(page, 'Añadir esta ubicación a «Café Luna»').tap()

  await expect(title(page)).toHaveText('Café Luna')
  await expect(ways(page)).toHaveText(['Sol 330 m', 'Norte 9,7 km'])
  await page.reload()
  await expect(rows(page)).toHaveText([
    'Café LunaCafé · ★ 4 · 2 ubicaciones330 mPendiente', 'Bar TorreBar780 mPendiente',
  ])
})

test('a similar place can be opened, or saved anyway', async ({ page }) => {
  await openWith(page, [LUNA, BAR])
  await writeByHand(page, 'Luna')
  await expect(warning(page)).toBeEmpty()
  await button(page, 'Añadir ubicación').tap()
  await button(page, /^Estoy aquí ahora/).tap()
  await expect(page.getByText('Tu ubicación actual')).toBeVisible()
  await expect(warning(page)).toBeEmpty()
  await button(page, 'Cambiar la ubicación').tap()
  await searchLocation(page, '40.411, -3.7')
  await expect(warning(page)).toHaveText('Ya tienes un sitio parecido')

  // Something would be lost, so it asks first.
  page.once('dialog', (dialog) => { void dialog.dismiss() })
  await button(page, /^Café Luna/).tap()
  await expect(page.getByLabel('Nombre')).toHaveValue('Luna')

  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Luna')
  await button(page, 'Sitios').tap()
  await expect(rows(page)).toHaveCount(3)

  await writeByHand(page, 'Bar Torre')
  await button(page, /^Bar Torre/).tap()
  await expect(title(page)).toHaveText('Bar Torre')
  await button(page, 'Sitios').tap()
  await expect(rows(page)).toHaveCount(3)
})

test('a new phone recovers all the locations from the copy', async ({ page, browser, baseURL }) => {
  await openWith(page, [LUNA, BAR])
  await button(page, 'Ajustes').tap()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Crear una copia').tap()])
  const copy = await readFile(await download.path())

  const context = await browser.newContext({ baseURL })
  const phone = await context.newPage()
  await phone.goto('./')
  await button(phone, 'Ajustes').tap()
  await phone.getByLabel('Archivo de la copia').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: copy })
  phone.once('dialog', (dialog) => { void dialog.accept() })
  await button(phone, 'Reemplazar todo').tap()
  await expect(phone.getByText('Copia restaurada.')).toBeVisible()
  await button(phone, 'Sitios').tap()
  await phone.getByText('Café Luna').tap()

  await expect(ways(phone)).toHaveText(['Sol 330 m', 'Norte 9,7 km', '40.3, -3.7 13 km'])
  await context.close()
})

test('long names of places and zones fit the screen', async ({ page }) => {
  await fakeMap(page)
  const long = 'larguísimo'.repeat(12)
  const place = {
    name: `Café ${long}`, location: { lat: 40.41, lng: -3.7, label: `Calle ${long}` },
    moreLocations: [{ lat: 40.5, lng: -3.7, label: `Avenida Inventada de los Nombres Largos ${long}` }],
  }
  await openWith(page, [place])
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth
    + [...document.querySelectorAll('main')].reduce((sum, main) => sum + main.scrollWidth - main.clientWidth, 0))
  expect(await overflow()).toBe(0)

  await button(page, 'Mapa').tap()
  await button(page, /^Café .*Calle/).tap()
  // The card is higher than its space, and scrolls.
  await rows(page).getByText('Pendiente').scrollIntoViewIfNeeded()
  await expect(rows(page).getByText('Pendiente')).toBeInViewport({ ratio: 1 })
  expect(await overflow()).toBe(0)
  await rows(page).getByRole('button').tap()
  await expect(ways(page)).toHaveCount(2)
  expect(await overflow()).toBe(0)
  await button(page, 'Editar').tap()
  await expect(button(page, /^Cambiar /)).toHaveCount(2)
  expect(await overflow()).toBe(0)
  await button(page, 'Cancelar').tap()
  await button(page, 'Mapa').tap()
  await button(page, 'Lista').tap()

  await writeWithLocation(page, '41, -3.7', place.name)
  await expect(button(page, /^Añadir esta ubicación a/)).toBeVisible()
  expect(await overflow()).toBe(0)
})

test.describe('with 1,000 places of five locations', () => {
  /** A grid of about 90 x 130 kilometres, where all the names share a word. */
  const places = Array.from({ length: 1000 }, (_, i) => {
    const [location, ...moreLocations] = Array.from({ length: 5 }, (_, j) => {
      const at = i * 5 + j
      return { lat: 40 + (at % 80) / 100, lng: -4.4 + Math.floor(at / 80) / 40, label: `Zona ${String(j)}` }
    })
    return { name: `Sitio ${String(i)}`, location, moreLocations }
  })

  test('the list, the warning and the map are not slow', { tag: '@speed' }, async ({ page }) => {
    // Safari for Windows needs 15 seconds only to save the places.
    test.slow()
    await fakeMap(page)
    await openWith(page, places)
    await expect(title(page)).toHaveText('Cerca de ti')
    await expect(rows(page)).toHaveCount(1000)

    /** Time from doing something until the screen is painted again. */
    const note = (type: string, elapsed: number) => {
      test.info().annotations.push({ type, description: `${String(Math.round(elapsed))} ms` })
      expect(elapsed, type).toBeLessThan(1000)
    }
    const write = (input: ReturnType<Page['getByLabel']>, text: string) => input.evaluate(
      async (element: HTMLInputElement, written) => {
        const start = performance.now()
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(element, written)
        element.dispatchEvent(new Event('input', { bubbles: true }))
        await new Promise((resolve) => { requestAnimationFrame(() => { setTimeout(resolve) }) })
        return performance.now() - start
      }, text)

    note('search time', await write(page.getByRole('searchbox'), 'sitio 77'))
    await expect(rows(page)).toHaveCount(19)
    await page.getByRole('searchbox').fill('')

    await writeWithLocation(page, '40.4, -3.7', '')
    // All the names share this word, so all the distances are measured.
    note('warning time', await write(page.getByLabel('Nombre'), 'sitio'))
    await expect(warning(page)).toHaveText('Ya tienes un sitio parecido')
    await button(page, 'Atrás').tap()
    await button(page, 'Cancelar').tap()

    const opening = await button(page, 'Mapa').evaluate((open: HTMLButtonElement) => new Promise<number>((resolve) => {
      const start = performance.now()
      open.click()
      const check = () => {
        if (document.querySelector('.user-dot')) resolve(performance.now() - start)
        else requestAnimationFrame(check)
      }
      check()
    }))
    test.info().annotations.push({ type: 'opening time', description: `${String(Math.round(opening))} ms` })
    expect(opening).toBeLessThan(3000)
  })
})
