import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '../test'
import { photonAnswer } from '../../fixtures/photon'
import { fakeMap } from '../fakeMap'
import { fakeSearch } from '../fakeSearch'
import { searchBox, shopOf } from '../newPlace'
import { createOldDatabase, OLD_DATABASES, readDatabase } from '../oldDatabase'
import { openWith } from '../openWith'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')

const PLACES = [{ name: 'Bar Torre', categoryId: 'bar', location: { lat: 40.42, lng: -3.7 } }]
const BOOK = {
  name: 'Libro', recipients: ['Marta'], occasions: ['Cumpleaños'], price: 25, shop: 'El Peón',
  location: { lat: 40.41, lng: -3.7 },
}

test('the places of the previous version are all there, and ideas can be added next to them', async ({ page }) => {
  await createOldDatabase(page, 1)

  await page.goto('./')

  await expect(rows(page)).toHaveText(['Café AlfilCategoría propiaPendiente', 'Mercadillo del RíoMercadillo · €€ · ★ 4Visitado'])
  expect(await readDatabase(page)).toEqual({
    ...OLD_DATABASES[1], ideas: [], photos: [], thumbnails: [], trips: [], marks: [], settings: [],
  })

  await button(page, 'Ideas').tap()
  await button(page, 'Añadir idea').tap()
  await page.getByLabel('Nombre').fill('Libro')
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Libro')
  await page.reload()

  await expect(rows(page)).toHaveCount(2)
  await button(page, 'Ideas').tap()
  await expect(rows(page)).toHaveText(['Libro'])
  expect(await readDatabase(page)).toMatchObject(OLD_DATABASES[1])
})

test('an idea with every field can be added, read, edited and deleted', async ({ page }) => {
  const calls = await fakeSearch(page, photonAnswer(
    { name: 'Librería El Peón', street: 'Calle Inventada', housenumber: '3', city: 'Madrid', lat: 40.41, lng: -3.7 },
  ))
  await page.goto('./')
  await button(page, 'Ideas').tap()
  await button(page, 'Añadir idea').tap()
  await page.getByLabel('Nombre').fill('Libro de aperturas')
  await page.getByLabel('Para quién').fill('Marta')
  await button(page, 'Añadir persona').tap()
  await page.getByLabel('Para quién').fill('Luis')
  await page.getByLabel('Para quién').press('Enter')
  await page.getByLabel('Precio aproximado (€)').fill('24,95')
  await page.getByLabel('Web').fill('libreria.example/aperturas')
  await button(page, 'Más detalles').tap()
  await page.getByLabel('Ocasión', { exact: true }).fill('Cumpleaños')
  await button(page, 'Añadir ocasión').tap()
  await button(page, 'Añadir tienda').tap()
  await searchBox(page).fill('peon madrid')
  await button(page, 'Buscar').tap()
  await rows(page).getByRole('button').tap()
  await expect(shopOf(page)).toHaveText('TiendaLibrería El Peón Calle Inventada 3, MadridCambiar')
  await page.getByLabel('Notas').fill('Tapa dura')
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Libro de aperturas')
  // The service only receives the shop: never the idea or who it is for.
  expect(calls).toHaveLength(1)
  expect(new URL(calls[0]).searchParams.get('q')).toBe('peon madrid')

  await page.reload()
  await button(page, 'Ideas').tap()
  await expect(rows(page)).toHaveText(['Libro de aperturasPara Marta, Luis · Cumpleaños24,95 €'])
  await rows(page).getByRole('button').tap()
  await expect(page.locator('dl > div')).toHaveText([
    'Para quiénMarta, Luis', 'OcasiónCumpleaños', 'Precio24,95 €', 'TiendaLibrería El Peón',
  ])
  await expect(page.getByRole('link')).toHaveText(['Cómo llegar', 'Ver en Google Maps', 'Web'])
  await expect(page.getByRole('link', { name: 'Web' })).toHaveAttribute('href', 'https://libreria.example/aperturas')
  await expect(page.getByText('Tapa dura')).toBeVisible()

  await button(page, 'Editar').tap()
  await page.getByLabel('Nombre').fill('Manual')
  await button(page, 'Quitar persona Luis').tap()
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Manual')
  await expect(page.locator('dl > div').first()).toHaveText('Para quiénMarta')

  await button(page, 'Editar').tap()
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Borrar idea').tap()
  await expect(page.getByText('Todavía no hay ideas.')).toBeVisible()
  await page.reload()
  await button(page, 'Ideas').tap()
  await expect(page.getByText('Todavía no hay ideas.')).toBeVisible()
})

test.describe('with permission', () => {
  test.use({ permissions: ['geolocation'], geolocation: { latitude: 40.413, longitude: -3.7 } })

  test('an idea with a shop is in the list and on the map, and stays in grey once it is bought', async ({ page }) => {
    const calls = await fakeMap(page)
    await openWith(page, PLACES, [BOOK, { name: 'Solo web' }])
    await expect(rows(page)).toHaveText([
      'LibroIdea · Para Marta · 25 €330 mPor comprar', 'Bar TorreBar780 mPendiente',
    ])

    await button(page, 'Mapa').tap()
    const pending = page.getByRole('button', { name: 'Libro, Idea, por comprar' })
    const bought = page.getByRole('button', { name: 'Libro, Idea, comprada' })
    const colour = (pin: typeof pending) => pin.locator('span').evaluate((circle) => getComputedStyle(circle).backgroundColor)
    await expect(pending).toBeInViewport({ ratio: 1 })
    expect(await colour(pending)).toBe('rgb(179, 32, 44)')
    await pending.tap()
    await rows(page).getByRole('button').tap()
    await expect(title(page)).toHaveText('Libro')
    await button(page, 'Comprada').tap()
    await expect(button(page, 'Comprada')).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Mapa').tap()

    await expect(bought).toBeVisible()
    expect(await colour(bought)).toBe('rgb(97, 97, 106)')
    await button(page, 'Lista').tap()
    await expect(rows(page).first()).toHaveText('LibroIdea · Para Marta · 25 €330 mComprada')
    await button(page, 'Pendientes').tap()
    await expect(rows(page)).toHaveText(['Bar TorreBar780 mPendiente'])
    for (const call of calls) expect(call).not.toMatch(/libro|marta|pe[oó]n|40\.41/i)
  })
})

test('searches and filters the ideas, apart from the places', async ({ page }) => {
  await openWith(page, PLACES, [
    BOOK, { name: 'Dado', recipients: ['Luis'], price: 12 }, { name: 'Reloj', recipients: ['Marta'], price: 200 },
    { name: 'Vela', recipients: ['Marta'] },
  ])
  await button(page, 'Ideas').tap()
  await page.getByRole('searchbox').fill('marta')
  await expect(rows(page)).toHaveCount(3)

  await button(page, 'Filtros').tap()
  await button(page, 'Hasta 50 €').tap()
  await button(page, 'Ver 1 idea y 1 sin dato').tap()
  await expect(rows(page)).toHaveText(['LibroPara Marta · Cumpleaños25 €', 'VelaPara Marta'])

  await button(page, 'Sitios').tap()
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await expect(button(page, 'Filtros')).toBeVisible()
  await expect(rows(page)).toHaveCount(2)
})

test('a new phone recovers the places and the ideas from the copy', async ({ page, browser, baseURL }) => {
  await openWith(page, PLACES, [BOOK, { name: 'Taza', bought: true }])
  await button(page, 'Ajustes').tap()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Crear una copia').tap()])
  await expect(page.getByText('Copia creada con 1 sitio y 2 ideas.')).toBeVisible()
  const copy = await readFile(await download.path())

  const context = await browser.newContext({ baseURL })
  const phone = await context.newPage()
  await phone.goto('./')
  await button(phone, 'Ajustes').tap()
  await phone.getByLabel('Archivo de la copia').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: copy })
  await expect(phone.getByRole('definition').nth(1)).toHaveText('1 sitio y 2 ideas')
  phone.once('dialog', (dialog) => { void dialog.accept() })
  await button(phone, 'Reemplazar todo').tap()
  await expect(phone.getByText('Copia restaurada.')).toBeVisible()

  expect(await readDatabase(phone)).toEqual(await readDatabase(page))
  await context.close()
})

test('long texts fit the screen', async ({ page }) => {
  const long = 'larguísimo'.repeat(12)
  await openWith(page, [], [{ ...BOOK, name: long, recipients: [long], occasions: [long], shop: long, price: 999999.99 }])
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth
    + [...document.querySelectorAll('main, .place-list')].reduce((sum, box) => sum + box.scrollWidth - box.clientWidth, 0))
  expect(await overflow()).toBe(0)

  await button(page, 'Ideas').tap()
  expect(await overflow()).toBe(0)
  await button(page, 'Filtros').tap()
  expect(await overflow()).toBe(0)
  await button(page, 'Cerrar').tap()

  await rows(page).getByRole('button').tap()
  expect(await overflow()).toBe(0)
  await button(page, 'Editar').tap()
  expect(await overflow()).toBe(0)
  await button(page, 'Borrar idea').scrollIntoViewIfNeeded()
  await expect(button(page, 'Borrar idea')).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Guardar')).toBeInViewport({ ratio: 1 })
})

test.describe('with 1,000 places and 1,000 ideas', () => {
  test.use({ permissions: ['geolocation'], geolocation: { latitude: 41, longitude: -3.7 } })

  test('searches in both lists without delay', { tag: '@speed' }, async ({ page }) => {
    // Safari for Windows needs half a minute only to save them.
    test.slow()
    const location = (i: number) => ({ lat: 41 - i / 1000, lng: -3.7 })
    await openWith(
      page,
      Array.from({ length: 1000 }, (_, i) => ({ name: `Sitio ${String(i)}`, location: location(i) })),
      Array.from({ length: 1000 }, (_, i) => ({ name: `Regalo ${String(i)}`, recipients: ['Marta'], price: i, location: location(i) })),
    )
    /** Milliseconds from writing until the list has this many rows and they are drawn. */
    const search = (text: string, count: number) => page.getByRole('searchbox').evaluate((box: HTMLInputElement, [value, expected]) =>
      new Promise<number>((resolve) => {
        const start = performance.now()
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(box, value)
        box.dispatchEvent(new Event('input', { bubbles: true }))
        const check = () => {
          if (document.querySelectorAll('li').length === expected) resolve(performance.now() - start)
          else requestAnimationFrame(check)
        }
        requestAnimationFrame(check)
      }), [text, count] as const)

    await expect(rows(page)).toHaveCount(2000)
    const inPlaces = await search('regalo 77', 19)
    const allPlaces = await search('', 2000)
    await button(page, 'Ideas').tap()
    await expect(rows(page)).toHaveCount(1000)
    const inIdeas = await search('marta 77', 19)
    test.info().annotations.push({
      type: 'search time', description: [inPlaces, allPlaces, inIdeas].map(Math.round).join(', '),
    })

    expect(Math.max(inPlaces, allPlaces, inIdeas)).toBeLessThan(1000)
  })
})
