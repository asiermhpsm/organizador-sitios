import { expect, test, type Locator, type Page } from '../test'
import { ALFIL, ALFIL_FAR, photonAnswer } from '../../fixtures/photon'
import { fakeMap } from '../fakeMap'
import { fakeSearch } from '../fakeSearch'
import { searchLocation, writeByHand } from '../newPlace'
import { openWith } from '../openWith'
import { savePhotosDirectly, SUNSET } from '../photos'

test.describe.configure({ mode: 'parallel' })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name })
const part = (page: Page, name: string) => page.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name })
const row = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name }).getByRole('button').first()

/** What the gesture from the edge of the screen does in the iPhone. */
const swipeBack = (page: Page) => page.evaluate(() => { history.back() })
/** Steps back that the gesture still has. */
const stepsBack = (page: Page) => page.evaluate(() => (history.state as { depth?: number } | null)?.depth ?? 0)

const ROME = { name: 'Roma', country: 'IT', location: { lat: 41.89, lng: 12.48 } }
const ITALY = { name: 'Vacaciones', countries: ['IT'], cities: [ROME], dates: { start: '2025-10-05', end: '2025-10-10' } }

const many = (name: string, more: (i: number) => object = () => ({})) =>
  Array.from({ length: 40 }, (_, i) => ({ name: `${name} ${String(i).padStart(2, '0')}`, ...more(i) }))

const scrollOf = (list: Locator) => list.evaluate((element) => element.scrollTop)

/** Opens something far down in a list, returns in both ways, and expects the list to be where it was. */
async function expectSamePosition(page: Page, list: Locator, target: Locator, open: string | RegExp, back: string) {
  await target.scrollIntoViewIfNeeded()
  const before = await scrollOf(list)
  expect(before).toBeGreaterThan(200)

  await target.tap()
  await expect(title(page)).toHaveText(open)
  await button(page, back).tap()
  await expect(target).toBeInViewport()
  expect(await scrollOf(list)).toBe(before)

  await target.tap()
  await expect(title(page)).toHaveText(open)
  await swipeBack(page)
  await expect(target).toBeInViewport()
  expect(await scrollOf(list)).toBe(before)
}

test('the list of places is where it was after opening one or another tab', async ({ page }) => {
  await openWith(page, many('Sitio'))
  const list = page.locator('.place-list')

  await expectSamePosition(page, list, row(page, 'Sitio 30'), 'Sitio 30', 'Sitios')

  const before = await scrollOf(list)
  await tab(page, 'Ajustes').tap()
  await expect(title(page)).toHaveText('Ajustes')
  await tab(page, 'Sitios').tap()
  await expect(row(page, 'Sitio 30')).toBeInViewport()
  expect(await scrollOf(list)).toBe(before)
})

test('a list with other filters starts at the top', async ({ page }) => {
  await openWith(page, many('Sitio', (i) => ({ price: i < 30 ? 1 : 2 })))
  await row(page, 'Sitio 28').scrollIntoViewIfNeeded()

  await button(page, 'Precio').tap()
  await button(page, '€').tap()
  await button(page, 'Cerrar').tap()

  await expect(row(page, 'Sitio 00')).toBeInViewport()
  expect(await scrollOf(page.locator('.place-list'))).toBe(0)
})

test('the list of ideas is where it was', async ({ page }) => {
  await openWith(page, [], many('Idea'))
  await tab(page, 'Ideas').tap()

  await expectSamePosition(page, page.locator('.place-list'), row(page, 'Idea 30'), 'Idea 30', 'Ideas')
})

test('the three parts of the trips are where they were', async ({ page }) => {
  await openWith(page, [], [], many('Viaje', (i) => ({ countries: ['IT'], dates: { start: String(1980 + i), end: String(1980 + i) } })))
  await tab(page, 'Viajes').tap()

  await expectSamePosition(
    page, page.locator('.travel-summary'), page.getByRole('button', { name: /^España/ }),
    'España', 'Resumen',
  )
  await part(page, 'Viajes').tap()
  await expectSamePosition(page, page.locator('.place-list'), row(page, 'Viaje 05'), 'Viaje 05', 'Viajes')
  await part(page, 'Países').tap()
  await expectSamePosition(
    page, page.locator('.place-list'), page.getByRole('button', { name: 'Japón', exact: true }), 'Japón', 'Países',
  )
})

test('the gesture closes one by one the screens of a place, without leaving the app', async ({ page }) => {
  await fakeMap(page)
  await openWith(page, [{ name: 'Café Alfil', photos: ['sunset'] }], [], [{ ...ITALY, placeIds: ['0'] }])
  await savePhotosDirectly(page, [SUNSET])
  await page.reload()

  await row(page, 'Café Alfil').tap()
  await button(page, 'Editar').tap()
  await button(page, 'Añadir ubicación').tap()
  await expect(title(page)).toHaveText('Ubicación')
  await swipeBack(page)
  await expect(title(page)).toHaveText('Editar sitio')
  await swipeBack(page)
  await expect(title(page)).toHaveText('Café Alfil')

  await page.getByRole('button', { name: /^Ver foto/ }).tap()
  await expect(title(page)).toHaveText('Foto')
  await swipeBack(page)
  await expect(title(page)).toHaveText('Café Alfil')

  await row(page, 'Vacaciones').tap()
  await expect(title(page)).toHaveText('Vacaciones')
  await row(page, 'Café Alfil').tap()
  await expect(button(page, 'Viaje')).toBeVisible()
  await swipeBack(page)
  await expect(title(page)).toHaveText('Vacaciones')
  await swipeBack(page)
  await expect(title(page)).toHaveText('Café Alfil')
  await swipeBack(page)
  await expect(title(page)).toHaveText('Sitios')
  await expect.poll(() => stepsBack(page)).toBe(0)
})

test('the gesture goes back one by one through the steps of a new place, without losing what was found', async ({ page }) => {
  await fakeSearch(page, photonAnswer(ALFIL, ALFIL_FAR))
  await openWith(page, [])
  await button(page, 'Añadir sitio').tap()
  await searchLocation(page, 'alfil')
  await page.getByRole('listitem').first().getByRole('button').tap()
  await page.getByLabel('Nombre').fill('Mi café')
  await button(page, 'Cambiar la ubicación').tap()
  await expect(title(page)).toHaveText('Ubicación')
  await expect.poll(() => stepsBack(page)).toBe(3)

  await swipeBack(page)
  await expect(page.getByLabel('Nombre')).toHaveValue('Mi café')
  await swipeBack(page)
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('listitem').last().getByRole('button').tap()
  await expect(page.getByLabel('Nombre')).toHaveValue('Mi café')
  await swipeBack(page)
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await swipeBack(page)
  await expect(title(page)).toHaveText('Sitios')
  await expect.poll(() => stepsBack(page)).toBe(0)
})

test('the gesture closes the screens of the trips', async ({ page }) => {
  await openWith(page, [], [], [ITALY])
  await tab(page, 'Viajes').tap()

  for (const [open, name] of [
    ['Ampliar', 'Mapa de viajes'], [/^España por provincias/, 'España'], ['Imagen para compartir', 'Compartir'],
    [/^Elegir mi ciudad/, 'Tu ciudad'],
  ] as const) {
    await page.getByRole('button', { name: open }).tap()
    await expect(title(page)).toHaveText(name)
    await swipeBack(page)
    await expect(title(page)).toHaveText('Viajes')
  }

  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad, país o lugar').tap()
  await expect(title(page)).toHaveText('Dónde')
  await swipeBack(page)
  await expect(title(page)).toHaveText('Nuevo viaje')
  await swipeBack(page)
  await expect(title(page)).toHaveText('Viajes')
  await expect.poll(() => stepsBack(page)).toBe(0)
})

test('the gesture closes the search of the shop, and the idea is still being written', async ({ page }) => {
  await openWith(page, [])
  await tab(page, 'Ideas').tap()
  await button(page, 'Añadir idea').tap()
  await page.getByLabel('Nombre').fill('Libro')
  await button(page, 'Añadir tienda').tap()
  await expect(title(page)).toHaveText('Tienda')

  await swipeBack(page)

  await expect(title(page)).toHaveText('Nueva idea')
  await expect(page.getByLabel('Nombre')).toHaveValue('Libro')
  await swipeBack(page)
  await expect(title(page)).toHaveText('Ideas')
  await expect.poll(() => stepsBack(page)).toBe(0)
})

test('the gesture asks before losing a category or the places of a trip', async ({ page }) => {
  await openWith(page, [{ name: 'Café Alfil' }], [], [ITALY])
  await tab(page, 'Ajustes').tap()
  await page.getByRole('button', { name: /^Categorías/ }).tap()
  await expect(title(page)).toHaveText('Categorías')
  await page.getByRole('button', { name: /^Bar/ }).tap()
  await expect(title(page)).toHaveText('Editar categoría')
  await swipeBack(page)
  await expect(title(page)).toHaveText('Categorías')

  await page.getByRole('button', { name: /^Bar/ }).tap()
  await page.getByLabel('Nombre').fill('Taberna')
  page.once('dialog', (dialog) => { void dialog.dismiss() })
  await swipeBack(page)
  await expect.poll(() => stepsBack(page)).toBe(2)
  await expect(page.getByLabel('Nombre')).toHaveValue('Taberna')
  page.once('dialog', (dialog) => { void dialog.accept() })
  await swipeBack(page)
  await expect(title(page)).toHaveText('Categorías')
  await expect(page.getByText('Taberna')).toHaveCount(0)
  await swipeBack(page)
  await expect(title(page)).toHaveText('Ajustes')

  await tab(page, 'Viajes').tap()
  await part(page, 'Viajes').tap()
  await row(page, 'Vacaciones').tap()
  await page.getByRole('button', { name: /sitios/i }).last().tap()
  await expect(title(page)).toHaveText('Sitios del viaje')
  await row(page, 'Café Alfil').tap()
  const questions: string[] = []
  page.once('dialog', (dialog) => { questions.push(dialog.message()); void dialog.accept() })
  await swipeBack(page)
  await expect(title(page)).toHaveText('Vacaciones')
  expect(questions).toEqual(['¿Salir sin guardar los cambios?'])
})

test('closing with the buttons leaves no steps behind, and going forward opens nothing', async ({ page }) => {
  await openWith(page, [{ name: 'Café Alfil' }])
  for (let i = 0; i < 3; i++) {
    await row(page, 'Café Alfil').tap()
    await button(page, 'Editar').tap()
    await button(page, 'Cancelar').tap()
    await expect(title(page)).toHaveText('Café Alfil')
    await button(page, 'Sitios').tap()
    await expect(title(page)).toHaveText('Sitios')
  }
  await expect.poll(() => stepsBack(page)).toBe(0)

  await row(page, 'Café Alfil').tap()
  await swipeBack(page)
  await expect(title(page)).toHaveText('Sitios')
  await page.evaluate(() => { history.forward() })
  await expect.poll(() => stepsBack(page)).toBe(0)
  await expect(title(page)).toHaveText('Sitios')

  await row(page, 'Café Alfil').tap()
  await swipeBack(page)
  await expect(title(page)).toHaveText('Sitios')
})

test('the gesture goes where the button would after adding a place from another tab', async ({ page }) => {
  await page.goto('./')
  await tab(page, 'Ajustes').tap()
  await writeByHand(page, 'Café Alfil')
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Café Alfil')
  await expect(button(page, 'Sitios')).toBeVisible()

  await swipeBack(page)

  await expect(title(page)).toHaveText('Sitios')
  await expect(row(page, 'Café Alfil')).toBeVisible()
})

test('the gesture works after the app is loaded again with something open', async ({ page }) => {
  await openWith(page, [{ name: 'Café Alfil' }])
  await row(page, 'Café Alfil').tap()
  await button(page, 'Editar').tap()
  await expect.poll(() => stepsBack(page)).toBe(2)
  await page.reload()

  // Without waiting, as if the user were very fast.
  await button(page, 'Añadir sitio').tap()
  await expect(title(page)).toHaveText('Añadir sitio')
  await expect.poll(() => stepsBack(page)).toBe(1)
  await swipeBack(page)
  await expect(title(page)).toHaveText('Sitios')
  await expect.poll(() => stepsBack(page)).toBe(0)
})
