import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { readDatabase } from '../oldDatabase'
import { openWith } from '../openWith'
import { BLUE, cameraFile, pngFile, readPhoto, RED } from '../photos'
import { colourAt, world } from '../worldMap'

test.describe.configure({ mode: 'parallel' })

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name })
const part = (page: Page, name: string) => page.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name })

const city = (name: string, country: string, lat: number, lng: number) => ({ name, country, location: { lat, lng } })
const ITALY = { countries: ['IT'], cities: [city('Roma', 'IT', 41.89, 12.48)], dates: { start: '2025-10-05', end: '2025-10-10' } }
const GRANADA = { countries: ['ES'], cities: [city('Granada', 'ES', 37.18, -3.6)], dates: { start: '2019', end: '2019' } }

/** Where Italy is when the large map opens, in pixels from its centre. */
const ITALY_AT = { x: 13, y: -42 }
const ITALY_ON_GLOBE_AT = { x: 5, y: -48 }
const ATLANTIC_AT = { x: -80, y: 0 }
const VISITED = [179, 32, 44]
const WANTED = [87, 121, 173]

async function openTrips(page: Page, where: string, trips: object[]): Promise<void> {
  await openWith(page, [], [], trips)
  await tab(page, 'Viajes').tap()
  await part(page, where).tap()
}

/** Chooses the photo of the trip that is being written. */
async function choosePhoto(page: Page, file: ReturnType<typeof pngFile>): Promise<void> {
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), button(page, 'Añadir foto').tap()])
  await picker.setFiles(file)
  await expect(page.getByAltText(/^Foto/)).toHaveCount(1)
}

/** Opens another phone with the app, restores there the copy of this one and compares what both have. */
async function restoreInOther(page: Page, phone: Page): Promise<void> {
  await tab(page, 'Ajustes').tap()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, /^Crear una copia/).first().tap()])
  const buffer = await readFile(await download.path())
  await phone.goto('./')
  await tab(phone, 'Ajustes').tap()
  await phone.getByLabel('Archivo de la copia').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer })
  phone.once('dialog', (dialog) => { void dialog.accept() })
  await button(phone, 'Reemplazar todo').tap()
  await expect(phone.getByText('Copia restaurada.')).toBeVisible()
  expect(await readDatabase(phone)).toEqual(await readDatabase(page))
}

test('a trip has a photo, stars and notes, that change and reach a new phone', async ({ page, browser, baseURL }) => {
  // Two phones and three photos.
  test.slow()
  await openTrips(page, 'Viajes', [ITALY])
  await rows(page).getByRole('button').tap()
  await button(page, 'Editar').tap()
  await button(page, 'Más detalles').tap()
  // With the phone upright, as the camera saves it.
  await choosePhoto(page, await cameraFile(page))
  await expect(button(page, 'Añadir foto')).toHaveCount(0)
  await page.getByLabel('Notas').fill('Dormir cerca del río.\nVolver en primavera.')
  await button(page, 'Guardar').tap()

  await expect(title(page)).toHaveText('Roma')
  await button(page, '4 de 5').tap()
  await expect(button(page, '4 de 5')).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await tab(page, 'Viajes').tap()
  await part(page, 'Viajes').tap()
  expect(await readPhoto(page.locator('.thumbnail img'))).toMatchObject({ size: [168, 168] })
  await rows(page).getByRole('button').tap()
  await expect(button(page, '4 de 5')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Dormir cerca del río.')).toBeVisible()
  const cover = page.getByRole('button', { name: /^Ver foto/ })
  expect(await readPhoto(cover.locator('img'), 0.9, 0.1)).toEqual({ size: [300, 400], color: RED })
  await cover.tap()
  await expect(title(page)).toHaveText('Foto')
  await button(page, 'Cerrar').tap()

  // Another photo takes the place of the first one, which is not kept.
  await button(page, 'Editar').tap()
  await button(page, /^Quitar .*foto/).tap()
  await choosePhoto(page, pngFile(BLUE))
  await button(page, 'Guardar').tap()
  expect(await readPhoto(cover.locator('img'))).toEqual({ size: [400, 300], color: BLUE })
  expect(await readDatabase(page)).toMatchObject({
    trips: [{ rating: 4, notes: 'Dormir cerca del río.\nVolver en primavera.', photos: [expect.any(String)] }],
    photos: [expect.anything()],
  })

  await button(page, 'Viajes').tap()
  const context = await browser.newContext({ baseURL })
  const phone = await context.newPage()
  await restoreInOther(page, phone)
  await tab(phone, 'Viajes').tap()
  await part(phone, 'Viajes').tap()
  expect(await readPhoto(phone.locator('.thumbnail img'))).toEqual({ size: [168, 168], color: BLUE })
  await context.close()

  await tab(page, 'Viajes').tap()
  await part(page, 'Viajes').tap()
  await rows(page).getByRole('button').tap()
  await button(page, 'Editar').tap()
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Borrar viaje').tap()
  await expect(page.getByText('Todavía no hay viajes.')).toBeVisible()
  expect(await readDatabase(page)).toMatchObject({ trips: [], photos: [], thumbnails: [] })
})

test('a country to visit is blue until there is a trip to it', async ({ page }) => {
  await openTrips(page, 'Países', [GRANADA])
  await page.getByLabel('Buscar un país').fill('italia')
  await rows(page).getByRole('button').last().tap()
  await button(page, 'Quiero ir').tap()
  await expect(button(page, 'Ya no quiero ir')).toBeVisible()
  await button(page, 'Países').tap()
  await page.getByLabel('Buscar un país').fill('')
  await button(page, 'Quiero ir').tap()
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toContainText('Italia')

  await part(page, 'Resumen').tap()
  await expect(page.getByText('1 país', { exact: true })).toBeVisible()
  await button(page, 'Ampliar').tap()
  await expect.poll(() => colourAt(page, ITALY_AT.x, ITALY_AT.y)).toEqual(WANTED)
  await button(page, 'Cerrar').tap()

  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad, país o lugar').tap()
  await page.getByLabel('Ciudad o país').fill('roma')
  await rows(page).first().getByRole('button').tap()
  await button(page, 'Hecho').tap()
  await button(page, 'No lo sé').tap()
  await button(page, 'Guardar').tap()
  await part(page, 'Resumen').tap()
  await expect(page.getByText('2 países')).toBeVisible()
  await button(page, 'Ampliar').tap()
  await expect.poll(() => colourAt(page, ITALY_AT.x, ITALY_AT.y)).toEqual(VISITED)
})

test('the provinces come from the trips, and others are marked on the map or in the list', async ({ page, browser, baseURL }) => {
  await openTrips(page, 'Resumen', [GRANADA])
  await button(page, /^España por provincias/).tap()
  await expect(page.getByText('1 de 50 provincias · 1 de 17 comunidades')).toBeVisible()
  await expect(button(page, 'Granada')).toBeDisabled()

  const { features } = JSON.parse(await readFile('src/geo/provinces.json', 'utf8')) as {
    features: { properties: { code: string } }[]
  }
  const shape = (code: string) => page.locator('.spain-map path').nth(features.findIndex(({ properties }) => properties.code === code))
  await shape('ES-TE').tap()
  await expect(button(page, 'Teruel')).toHaveAttribute('aria-pressed', 'true')
  await expect(shape('ES-TE')).toHaveCSS('fill', 'rgb(179, 32, 44)')
  // Granada was in a trip: touching it changes nothing.
  await shape('ES-GR').tap()
  await button(page, 'Melilla').tap()
  await expect(button(page, 'Melilla')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('2 de 50 provincias · 2 de 17 comunidades')).toBeVisible()
  await button(page, 'Sevilla').tap()
  await expect(page.getByText('3 de 50 provincias · 2 de 17 comunidades')).toBeVisible()
  await button(page, 'Sevilla').tap()
  await expect(page.getByText('2 de 50 provincias · 2 de 17 comunidades')).toBeVisible()

  await page.reload()
  await tab(page, 'Viajes').tap()
  await expect(button(page, /^España por provincias/)).toContainText('2 de 50')
  const context = await browser.newContext({ baseURL })
  await restoreInOther(page, await context.newPage())
  await context.close()
})

test('the map becomes a globe, and stays so after opening a country', async ({ page }) => {
  await openTrips(page, 'Resumen', [ITALY])
  await button(page, 'Ampliar').tap()
  await expect.poll(() => colourAt(page, ITALY_AT.x, ITALY_AT.y)).toEqual(VISITED)
  expect(await colourAt(page, ATLANTIC_AT.x, ATLANTIC_AT.y)).toEqual([255, 255, 255])
  await button(page, 'Globo').tap()
  await expect(button(page, 'Globo')).toHaveAttribute('aria-pressed', 'true')
  // The sea is only painted in the globe.
  await expect.poll(() => colourAt(page, ATLANTIC_AT.x, ATLANTIC_AT.y)).toEqual([236, 238, 242])
  await expect.poll(() => colourAt(page, ITALY_ON_GLOBE_AT.x, ITALY_ON_GLOBE_AT.y)).toEqual(VISITED)

  const box = await world(page).boundingBox()
  if (!box) throw new Error('There is no map')
  await page.touchscreen.tap(box.x + box.width / 2 + ITALY_ON_GLOBE_AT.x, box.y + box.height / 2 + ITALY_ON_GLOBE_AT.y)
  await expect(title(page)).toHaveText('Italia')
  await button(page, 'Mapa').tap()
  await expect(button(page, 'Globo')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Plano').tap()
  await expect(button(page, 'Plano')).toHaveAttribute('aria-pressed', 'true')
})

test('the picture to share is a PNG with the map in red and nothing else of the trips', async ({ page }) => {
  await openTrips(page, 'Resumen', [{ ...ITALY, notes: 'Nota inventada', name: 'Viaje inventado' }, GRANADA])
  await button(page, 'Imagen para compartir').tap()
  const image = page.getByRole('img', { name: 'Mapa del mundo con 2 países, 1 continente, 2 ciudades, 1 % del mundo' })
  await expect(image).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Compartir imagen').tap()])

  expect(download.suggestedFilename()).toBe('mis-viajes.png')
  const file = await readFile(await download.path())
  expect(file.subarray(1, 4).toString()).toBe('PNG')
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1080, 1350])
  expect(file.includes('inventad')).toBe(false)
  const colours = await image.evaluate(async (element: HTMLImageElement) => {
    await element.decode()
    const canvas = document.createElement('canvas')
    canvas.width = element.naturalWidth
    canvas.height = element.naturalHeight
    const context = canvas.getContext('2d')
    context?.drawImage(element, 0, 0)
    const pixels = context?.getImageData(0, 0, canvas.width, canvas.height).data ?? []
    const count: Record<string, number> = {}
    for (let i = 0; i < pixels.length; i += 4) {
      const colour = `${String(pixels[i])},${String(pixels[i + 1])},${String(pixels[i + 2])}`
      count[colour] = (count[colour] ?? 0) + 1
    }
    return count
  })
  // Italy and Spain, and the rest of the world.
  expect(colours['179,32,44']).toBeGreaterThan(300)
  expect(colours['179,32,44']).toBeLessThan(5000)
  expect(colours['220,220,225']).toBeGreaterThan(50_000)
})
