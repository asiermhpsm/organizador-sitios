import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '../test'
import { openWith } from '../openWith'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** What the gesture from the edge of the screen does in the iPhone. */
const swipeBack = (page: Page) => page.evaluate(() => { history.back() })
const heading = (page: Page) => page.getByRole('heading', { level: 1 })

const PLACES = [
  { name: 'Café Alfil', categoryId: 'cafe', price: 1, tags: ['ajedrez'], notes: 'Tableros\nen la barra' },
  { name: 'Ramen Ñu', categoryId: 'restaurant', cuisine: 'Japonesa', visited: true, rating: 5 },
]

test('downloads the chosen places as a text that an AI can read', async ({ page }) => {
  await openWith(page, PLACES)
  await button(page, 'Ajustes').tap()
  await button(page, 'Lista para la IA').tap()
  await button(page, 'Filtros').tap()
  await button(page, 'Restaurante').tap()
  await button(page, 'Ver 1 sitio').tap()
  await expect(page.getByText('1 de 2 sitios')).toBeVisible()

  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Crear la lista').tap()])

  await expect(page.getByText('Lista creada con 1 sitio.')).toBeVisible()
  expect(download.suggestedFilename()).toMatch(/^rincones-lista-\d{4}-\d\d-\d\d\.txt$/)
  const text = await readFile(await download.path(), 'utf8')
  expect(text).toContain('\n1. Ramen Ñu\nCategoría: Restaurante\nEstado: Visitado\nValoración: 5 de 5\nCocina: Japonesa\n')
  expect(text).not.toContain('Alfil')
})

test('with a share menu, the list goes to it as soon as the button is pressed', async ({ page }) => {
  // The browser of the tests has no share menu: this one takes note of what it receives, as the phone would.
  await page.addInitScript(() => {
    const shared: unknown[] = []
    Object.assign(window, { shared })
    Object.defineProperty(Navigator.prototype, 'canShare', { value: () => true })
    Object.defineProperty(Navigator.prototype, 'share', {
      value: async ({ files }: { files: File[] }) => {
        const active = navigator.userActivation.isActive
        shared.push({ active, type: files[0].type, text: await files[0].text() })
      },
    })
  })
  await openWith(page, PLACES)
  await button(page, 'Ajustes').tap()
  await button(page, 'Lista para la IA').tap()

  await button(page, 'Crear la lista').tap()

  await expect(page.getByText('Lista creada con 2 sitios.')).toBeVisible()
  const [file] = await page.evaluate(() =>
    (window as unknown as { shared: { active: boolean; type: string; text: string }[] }).shared)
  expect(file).toMatchObject({ active: true, type: 'text/plain' })
  expect(file.text).toContain('Notas: Tableros\n  en la barra')
})

test('the gesture of going back closes the filters first, and then the list', async ({ page }) => {
  await openWith(page, PLACES)
  await button(page, 'Ajustes').tap()
  await button(page, 'Lista para la IA').tap()
  await button(page, 'Filtros').tap()
  await expect(heading(page)).toHaveText('Filtros')

  await swipeBack(page)
  await expect(heading(page)).toHaveText('Lista para la IA')
  await swipeBack(page)
  await expect(heading(page)).toHaveText('Ajustes')
})
