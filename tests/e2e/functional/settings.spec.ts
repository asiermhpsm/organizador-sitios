import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '../test'
import { writeByHand } from '../newPlace'
import { openWith } from '../openWith'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const heading = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')

const PLACES = [
  { name: 'Café Alfil', categoryId: 'cafe', price: 1, tags: ['ajedrez'], notes: 'Tableros\nen la barra' },
  { name: 'Feria', categoryId: 'event', visited: true, dates: { start: '2026-12-01', end: '2027-01-06', yearly: true } },
  { name: 'Senda', categoryId: 'route', routeKm: 9.5, location: { lat: 40.41, lng: -3.7 }, website: 'https://senda.example/' },
]
const ROWS = ['Café AlfilCafé · €Pendiente', 'FeriaEvento temporalVisitado', 'SendaRutaPendiente']

/** Creates a copy and returns its contents. The browser of the tests has no share menu, so it is downloaded. */
async function createCopy(page: Page): Promise<string> {
  await button(page, 'Ajustes').tap()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Crear una copia').tap()])
  expect(download.suggestedFilename()).toMatch(/^rincones-\d{4}-\d\d-\d\d\.json$/)
  return readFile(await download.path(), 'utf8')
}

/** Chooses a file in the picker, as the user would. */
async function chooseCopy(page: Page, content: string): Promise<void> {
  await button(page, 'Ajustes').tap()
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), button(page, 'Restaurar una copia').tap()])
  await picker.setFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(content) })
}

/** The saved content of a copy, without the moment when it was made. */
const contentOf = (copy: string) => ({ ...(JSON.parse(copy) as object), createdAt: 0 })

test('a new phone recovers everything from the copy', async ({ page, browser, baseURL }) => {
  await openWith(page, PLACES)
  await button(page, 'Ajustes').tap()
  await button(page, 'Categorías').tap()
  await button(page, 'Nueva').tap()
  await page.getByLabel('Nombre').fill('Hoteles')
  await button(page, 'Cama').tap()
  await button(page, 'Guardar').tap()
  await expect(button(page, 'Hoteles')).toBeVisible()
  await button(page, 'Ajustes').tap()
  await button(page, 'Ajustes').tap()
  await expect(page.getByText(/^Última copia: no consta/)).toBeVisible()
  const copy = await createCopy(page)
  await expect(page.getByText(/^Última copia: \d+ de .* de \d{4}\.$/)).toBeVisible()
  await page.reload()
  await button(page, 'Ajustes').tap()
  await expect(page.getByText(/^Última copia: \d+ de /)).toBeVisible()

  const context = await browser.newContext({ baseURL })
  const phone = await context.newPage()
  await phone.goto('./')
  await expect(phone.getByText('Todavía no hay sitios.')).toBeVisible()
  await chooseCopy(phone, copy)
  await expect(phone.getByRole('definition').last()).toHaveText('0 sitios')
  phone.once('dialog', (dialog) => { void dialog.accept() })
  await button(phone, 'Reemplazar todo').tap()
  await expect(phone.getByText('Copia restaurada.')).toBeVisible()
  // It is about each phone, not about the data.
  await expect(phone.getByText(/^Última copia: no consta/)).toBeVisible()
  await phone.reload()

  await expect(rows(phone)).toHaveText(ROWS)
  expect(contentOf(await createCopy(phone))).toEqual(contentOf(copy))
  await context.close()
})

test('merging recovers what was deleted and keeps the latest changes', async ({ page }) => {
  await openWith(page, PLACES)
  const copy = await createCopy(page)
  await button(page, 'Sitios').tap()
  await rows(page).filter({ hasText: 'Senda' }).getByRole('button').tap()
  await button(page, 'Editar').tap()
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Borrar sitio').tap()
  await expect(rows(page)).toHaveText(ROWS.slice(0, 2))
  await rows(page).filter({ hasText: 'Café' }).getByRole('button').tap()
  await button(page, 'Visitado').tap()
  await expect(button(page, 'Visitado')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Sitios').tap()

  await chooseCopy(page, copy)
  await button(page, 'Mezclar con lo que tengo').tap()
  await expect(page.getByText('Copia restaurada.')).toBeVisible()
  await button(page, 'Sitios').tap()

  await expect(rows(page)).toHaveText(['Café AlfilCafé · €Visitado', ...ROWS.slice(1)])
})

test('a damaged copy changes nothing', async ({ page }) => {
  await openWith(page, PLACES)
  const copy = await createCopy(page)

  await chooseCopy(page, copy.slice(0, copy.length / 2))

  await expect(page.getByRole('alert')).toContainText('No se ha cambiado nada')
  await button(page, 'Sitios').tap()
  await expect(rows(page)).toHaveText(ROWS)
})

test('with a share menu, the copy goes to it as a file', async ({ page }) => {
  // The browser of the tests has no share menu: this one takes note of what it receives, as the phone would.
  await page.addInitScript(() => {
    const shared: unknown[] = []
    Object.assign(window, { shared })
    Object.defineProperty(Navigator.prototype, 'canShare', { value: () => true })
    Object.defineProperty(Navigator.prototype, 'share', {
      value: async ({ files }: { files: File[] }) => {
        const active = navigator.userActivation.isActive
        shared.push({ active, name: files[0].name, text: await files[0].text() })
      },
    })
  })
  await openWith(page, PLACES)
  await button(page, 'Ajustes').tap()

  await button(page, 'Crear una copia').tap()

  await expect(page.getByText('Copia creada con 3 sitios.')).toBeVisible()
  const [file] = await page.evaluate(() =>
    (window as unknown as { shared: { active: boolean; name: string; text: string }[] }).shared)
  expect(file.active).toBe(true)
  expect(file.name).toMatch(/\.json$/)
  expect(contentOf(file.text)).toMatchObject({ app: 'rincones', places: PLACES })
})

test('an own category is used, renamed and deleted', async ({ page }) => {
  await openWith(page, [])
  await button(page, 'Ajustes').tap()
  await button(page, 'Categorías').tap()
  await button(page, 'Nueva').tap()
  await page.getByLabel('Nombre').fill('Hoteles')
  await button(page, 'Cama').tap()
  await button(page, 'Guardar').tap()
  await button(page, 'Ajustes').tap()
  await writeByHand(page, 'La Posada')
  await button(page, 'Ver todas').tap()
  await button(page, 'Hoteles').tap()
  await button(page, 'Guardar').tap()
  await expect(heading(page)).toHaveText('La Posada')
  await button(page, 'Sitios').tap()
  await expect(rows(page)).toHaveText(['La PosadaHotelesPendiente'])

  await button(page, 'Ajustes').tap()
  await button(page, 'Categorías').tap()
  await button(page, 'Hoteles').tap()
  await page.getByLabel('Nombre').fill('Alojamientos')
  await button(page, 'Guardar').tap()
  await expect(rows(page)).toHaveCount(13)
  await page.reload()
  await expect(rows(page)).toHaveText(['La PosadaAlojamientosPendiente'])

  await button(page, 'Ajustes').tap()
  await button(page, 'Categorías').tap()
  await button(page, 'Alojamientos').tap()
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Borrar categoría').tap()
  await expect(rows(page)).toHaveCount(12)
  await button(page, 'Ajustes').tap()
  await button(page, 'Sitios').tap()
  await expect(rows(page)).toHaveText(['La PosadaOtrosPendiente'])
})

test('the settings fit the screen, even with long names', async ({ page }) => {
  await openWith(page, PLACES)
  const overflow = () => page.evaluate(() => [...document.querySelectorAll('main, main > *, html')]
    .reduce((sum, box) => sum + Math.max(0, box.scrollWidth - box.clientWidth), 0))
  const copy = await createCopy(page)
  expect(await overflow()).toBe(0)
  // Nothing is hidden behind the bar.
  await expect(button(page, 'Restaurar una copia')).toBeInViewport({ ratio: 1 })

  await chooseCopy(page, copy)
  await expect(heading(page)).toHaveText('Restaurar una copia')
  expect(await overflow()).toBe(0)
  await button(page, 'Cancelar').tap()

  await button(page, 'Categorías').tap()
  await button(page, 'Nueva').tap()
  await page.getByLabel('Nombre').fill('Categoríalarguísima'.repeat(5))
  const size = await button(page, 'Helado').boundingBox()
  expect(Math.min(size?.width ?? 0, size?.height ?? 0)).toBeGreaterThanOrEqual(44)
  expect(await overflow()).toBe(0)
  await button(page, 'Guardar').tap()
  await expect(rows(page)).toHaveCount(13)
  expect(await overflow()).toBe(0)
})
