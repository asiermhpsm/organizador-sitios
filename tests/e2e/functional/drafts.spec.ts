import { expect, test, type Page } from '../test'
import { locationOf, searchLocation, shopOf, writeByHand, writeWithLocation } from '../newPlace'
import { readDatabase } from '../oldDatabase'
import { openWith } from '../openWith'
import { pngFile, readPhoto, RED } from '../photos'

test.describe.configure({ mode: 'parallel' })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name })
const notice = (page: Page) => page.getByRole('region', { name: 'Te quedó a medias' })

/** What the gesture from the edge of the screen does in the iPhone. */
const swipeBack = (page: Page) => page.evaluate(() => { history.back() })

/** Waits until the last thing written is kept, which takes an instant. */
async function expectKept(page: Page, text: string): Promise<void> {
  await expect.poll(() => page.evaluate(() => new Promise<string>((resolve) => {
    const request = indexedDB.open('rincones-drafts')
    request.onsuccess = () => {
      const { result } = request
      if (!result.objectStoreNames.contains('drafts')) {
        result.close()
        resolve('')
        return
      }
      const rows = result.transaction('drafts').objectStore('drafts').getAll()
      rows.onsuccess = () => {
        result.close()
        resolve(JSON.stringify(rows.result))
      }
    }
  }))).toContain(text)
}

test('a new place that was being written is still there after the app is loaded again', async ({ page }) => {
  await page.goto('./')
  await writeWithLocation(page, '40.41, -3.70', 'Café Alfil')
  await button(page, 'Café').tap()
  await button(page, 'Más detalles').tap()
  await page.locator('input[type=file]').setInputFiles(pngFile(RED))
  await expect(page.getByAltText(/^Foto/)).toHaveCount(1)
  await button(page, '€€').tap()
  await page.getByLabel('Etiquetas').fill('ajedrez')
  await page.getByLabel('Notas').fill('Prestan los tableros')
  await expectKept(page, 'Prestan los tableros')
  await page.reload()

  await expect(notice(page)).toContainText('Café Alfil')
  expect((await readDatabase(page)).places).toEqual([])
  await notice(page).getByRole('button', { name: 'Seguir' }).tap()

  await expect(title(page)).toHaveText('Añadir sitio')
  await expect(locationOf(page)).toContainText('40.41, -3.7')
  await expect(page.getByLabel('Nombre')).toHaveValue('Café Alfil')
  await expect(page.getByLabel('Etiquetas')).toHaveValue('ajedrez')
  expect(await readPhoto(page.getByAltText(/^Foto/))).toEqual({ size: [400, 300], color: RED })
  await button(page, 'Guardar').tap()

  await expect(title(page)).toHaveText('Café Alfil')
  expect((await readDatabase(page)).places).toMatchObject([{
    name: 'Café Alfil', categoryId: 'cafe', location: { lat: 40.41, lng: -3.7 }, price: 2, tags: ['ajedrez'],
    notes: 'Prestan los tableros', photos: [expect.any(String)],
  }])
  await button(page, 'Sitios').tap()
  await expect(title(page)).toHaveText('Sitios')
  await page.reload()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await expect(notice(page)).toHaveCount(0)
})

test('the gesture leaves a form without losing what is written', async ({ page }) => {
  await openWith(page, [{ name: 'Café Alfil', notes: 'Antes' }])
  await page.getByRole('listitem').getByRole('button').tap()
  await button(page, 'Editar').tap()
  await page.getByLabel('Notas').fill('Después')
  await expectKept(page, 'Después')
  await swipeBack(page)

  await expect(title(page)).toHaveText('Café Alfil')
  await expect(page.getByText('Antes')).toBeVisible()
  await expect(notice(page)).toBeVisible()
  // What is changed meanwhile is not undone.
  await button(page, 'Visitado').tap()
  await expect(button(page, 'Visitado')).toHaveAttribute('aria-pressed', 'true')
  await notice(page).getByRole('button', { name: 'Seguir' }).tap()
  await expect(title(page)).toHaveText('Editar sitio')
  await expect(page.getByLabel('Notas')).toHaveValue('Después')
  await button(page, 'Guardar').tap()

  await expect(page.getByText('Después')).toBeVisible()
  await expect(notice(page)).toHaveCount(0)
  expect((await readDatabase(page)).places).toMatchObject([{ notes: 'Después', visited: true }])
})

test('an idea and a trip are kept too, one after another, until they are given up', async ({ page }) => {
  await page.goto('./')
  await tab(page, 'Ideas').tap()
  await button(page, 'Añadir idea').tap()
  await page.getByLabel('Nombre').fill('Dado de madera')
  await page.getByLabel('Para quién').fill('Marta')
  await button(page, 'Añadir tienda').tap()
  await searchLocation(page, '40.41, -3.70')
  await page.getByLabel('Nombre de la tienda').fill('El Peón')
  await expectKept(page, 'El Peón')
  await page.reload()
  await tab(page, 'Ideas').tap()
  await notice(page).getByRole('button', { name: 'Seguir' }).tap()
  await expect(shopOf(page)).toHaveText('TiendaEl Peón Con ubicaciónCambiar')
  await swipeBack(page)
  await expect(notice(page)).toContainText('Dado de madera')

  await tab(page, 'Viajes').tap()
  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad, país o lugar').tap()
  await page.getByLabel('Lugar o Plus Code').fill('portugal')
  await page.getByRole('listitem').first().getByRole('button').tap()
  await button(page, 'Hecho').tap()
  await expectKept(page, 'PT')
  await page.reload()

  await expect(notice(page)).toContainText('Portugal')
  await notice(page).getByRole('button', { name: 'Seguir' }).tap()
  await expect(button(page, 'Quitar Portugal')).toBeVisible()
  await button(page, 'Cancelar').tap()

  await expect(notice(page)).toContainText('Dado de madera')
  page.once('dialog', (dialog) => { void dialog.dismiss() })
  await notice(page).getByRole('button', { name: 'Descartar' }).tap()
  await expect(notice(page)).toContainText('Dado de madera')
  page.once('dialog', (dialog) => { void dialog.accept() })
  await notice(page).getByRole('button', { name: 'Descartar' }).tap()
  await expect(notice(page)).toHaveCount(0)
  await page.reload()
  await expect(title(page)).toHaveText('Sitios')
  await expect(notice(page)).toHaveCount(0)
})

test('a form without changes, or given up, leaves nothing', async ({ page }) => {
  await page.goto('./')
  await button(page, 'Añadir sitio').tap()
  await swipeBack(page)
  await expect(title(page)).toHaveText('Sitios')
  await writeByHand(page, 'Café Alfil')
  await expectKept(page, 'Café Alfil')
  await button(page, 'Atrás').tap()
  await button(page, 'Cancelar').tap()

  await expect(title(page)).toHaveText('Sitios')
  await expect(notice(page)).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Todavía no hay sitios.')).toBeVisible()
  await expect(notice(page)).toHaveCount(0)
})
