import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { photonAnswer } from '../../fixtures/photon'
import { fakeSearch } from '../fakeSearch'
import { createOldDatabase, OLD_DATABASES, readDatabase } from '../oldDatabase'
import { openWith } from '../openWith'
import { colourAt, world } from '../worldMap'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name })
const part = (page: Page, name: string) => page.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name })

const ROME = { name: 'Roma', country: 'IT', location: { lat: 41.89, lng: 12.48 } }
const ITALY = { countries: ['IT'], cities: [ROME], dates: { start: '2025-10-05', end: '2025-10-10' } }
const PORTUGAL = { countries: ['PT'], dates: { start: '2018', end: '2018' } }

/** Adds cities or countries to the trip that is being written, choosing the first result of each. */
async function choose(page: Page, ...texts: string[]): Promise<void> {
  await button(page, 'Añadir ciudad o país').tap()
  for (const text of texts) {
    await page.getByLabel('Ciudad o país').fill(text)
    await rows(page).first().getByRole('button').tap()
    await expect(page.getByLabel('Ciudad o país')).toHaveValue('')
  }
  await button(page, 'Hecho').tap()
}

/** Where Italy is when the large map opens, in pixels from its centre. */
const ITALY_AT = { x: 13, y: -42 }
const RED = [179, 32, 44]

test('what the previous version saved is all there, and trips can be added next to it', async ({ page }) => {
  await createOldDatabase(page, 3)

  await page.goto('./')

  await expect(rows(page).first()).toBeVisible()
  expect(await readDatabase(page)).toEqual({ ...OLD_DATABASES[3], trips: [], marks: [], settings: [] })

  await tab(page, 'Viajes').tap()
  await button(page, 'Añadir viaje').tap()
  await choose(page, 'portugal')
  await button(page, 'No lo sé').tap()
  await button(page, 'Guardar').tap()
  await expect(rows(page)).toHaveText(['Portugal'])
  await page.reload()

  await tab(page, 'Viajes').tap()
  await expect(page.getByText('1 país')).toBeVisible()
  expect(await readDatabase(page)).toMatchObject({ ...OLD_DATABASES[3], trips: [{ countries: ['PT'] }] })
})

test('several trips can be added in a row, and everything is counted', async ({ page }) => {
  const calls = await fakeSearch(page, {})
  await page.goto('./')
  await tab(page, 'Viajes').tap()
  await button(page, 'Añadir viaje').tap()

  await choose(page, 'florence', 'roma')
  await page.getByLabel('Ida').fill('2025-10-05')
  await page.getByLabel('Vuelta').fill('2025-10-10')
  await button(page, 'Guardar y añadir otro').tap()
  await expect(page.getByText('Guardado: Florencia y Roma.')).toBeInViewport()

  await choose(page, 'tokio')
  await button(page, 'Mes').tap()
  await page.getByLabel('Mes del viaje').fill('2019-04')
  await button(page, 'Más detalles').tap()
  await page.getByLabel('Nombre del viaje').fill('Cerezos')
  await button(page, 'Guardar y añadir otro').tap()
  await expect(page.getByText('Guardado: Cerezos.')).toBeInViewport()

  await choose(page, 'portugal')
  await button(page, 'Año').tap()
  await page.getByLabel('Año del viaje').fill('2018')
  await button(page, 'Guardar').tap()

  await expect(rows(page)).toHaveText([
    'Florencia y RomaItalia · 5 al 10 oct · 6 días', 'CerezosJapón · abril', 'Portugal',
  ])
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['2025', '2019', '2018'])
  await page.reload()

  await tab(page, 'Viajes').tap()
  await expect(page.getByText('3 países')).toBeVisible()
  await expect(page.getByRole('definition')).toHaveText(['2', '3', '3', '6'])
  await expect(rows(page).first()).toHaveText('Europa2 de 45')
  await expect(world(page)).toBeVisible()
  // The map and the cities are inside the app.
  expect(calls).toEqual([])
})

test('a wrong date is explained, and a trip can be edited and deleted', async ({ page }) => {
  await openWith(page, [], [], [ITALY, PORTUGAL])
  await tab(page, 'Viajes').tap()
  await part(page, 'Viajes').tap()
  await rows(page).first().getByRole('button').tap()
  await expect(title(page)).toHaveText('Editar viaje')
  await expect(page.getByLabel('Ida')).toHaveValue('2025-10-05')

  await page.getByLabel('Vuelta').fill('2025-10-01')
  await button(page, 'Guardar').tap()
  await expect(page.getByText('La vuelta no puede ser anterior a la ida.')).toBeVisible()
  await expect(page.getByLabel('Vuelta')).toBeFocused()

  await page.getByLabel('Vuelta').fill('2025-10-12')
  await button(page, 'Guardar').tap()
  await expect(rows(page).first()).toHaveText('RomaItalia · 5 al 12 oct · 8 días')

  await rows(page).first().getByRole('button').tap()
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Borrar viaje').tap()
  await expect(rows(page)).toHaveText(['Portugal'])
})

test('a town that is not in the list is found on the Internet', async ({ page }) => {
  const calls = await fakeSearch(page, photonAnswer({ name: 'Aldea Inventada', country: 'España', lat: 40.01, lng: -3.02 }))
  await page.goto('./')
  await tab(page, 'Viajes').tap()
  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad o país').tap()
  await page.getByLabel('Ciudad o país').fill('aldea inventada')
  await button(page, 'No está: buscar un pueblo por internet').tap()
  expect(calls).toEqual([])
  await button(page, 'Buscar').tap()
  await rows(page).getByRole('button').tap()
  await button(page, 'Hecho').tap()
  await button(page, 'No lo sé').tap()
  await button(page, 'Guardar').tap()

  await expect(rows(page)).toHaveText(['Aldea InventadaEspaña'])
  expect(calls).toEqual(['https://photon.komoot.io/api/?q=aldea+inventada&limit=10&lang=default&osm_tag=place'])
  expect(await readDatabase(page)).toMatchObject({
    trips: [{ countries: ['ES'], cities: [{ name: 'Aldea Inventada', country: 'ES', location: { lat: 40.01, lng: -3.02 } }] }],
  })
})

test('countries are marked one after another, and are red on the map', async ({ page }) => {
  await openWith(page, [], [], [PORTUGAL])
  await tab(page, 'Viajes').tap()
  await button(page, 'Ampliar').tap()
  await expect(world(page)).toBeVisible()
  await expect.poll(() => colourAt(page, ITALY_AT.x, ITALY_AT.y)).toEqual([220, 220, 225])
  await button(page, 'Cerrar').tap()

  await part(page, 'Países').tap()
  await expect(button(page, 'Portugal, visitado')).toBeDisabled()
  for (const name of ['Italia', 'Francia', 'Suiza']) {
    await button(page, `${name}, visitado`).tap()
    await expect(button(page, `${name}, visitado`)).toHaveAttribute('aria-pressed', 'true')
  }
  await expect(page.getByText('4 de 45')).toBeVisible()
  await button(page, 'Visitados').tap()
  await expect(rows(page)).toHaveText(['Francia', 'Italia', 'Portugal1 viaje', 'Suiza'])

  await part(page, 'Resumen').tap()
  await expect(page.getByText('4 países')).toBeVisible()
  await button(page, 'Ampliar').tap()
  await expect(world(page)).toBeVisible()
  await expect.poll(() => colourAt(page, ITALY_AT.x, ITALY_AT.y)).toEqual(RED)
})

test('a country opens by touching it on the map', async ({ page }) => {
  await openWith(page, [], [], [ITALY])
  await tab(page, 'Viajes').tap()
  await button(page, 'Ampliar').tap()
  await expect.poll(() => colourAt(page, ITALY_AT.x, ITALY_AT.y)).toEqual(RED)

  const box = await world(page).boundingBox()
  if (!box) throw new Error('There is no map')
  await page.touchscreen.tap(box.x + box.width / 2 + ITALY_AT.x, box.y + box.height / 2 + ITALY_AT.y)

  await expect(title(page)).toHaveText('Italia')
  await expect(page.getByText('Europa · 1 viaje')).toBeVisible()
  await expect(page.getByRole('definition')).toHaveText(['octubre de 2025', 'Roma'])
  // The country is in the middle of its map.
  await expect.poll(() => colourAt(page, 20, 20)).toEqual(RED)
  await rows(page).getByRole('button').tap()
  await expect(title(page)).toHaveText('Editar viaje')
  await button(page, 'Cancelar').tap()
  await button(page, 'Mapa').tap()
  await expect(title(page)).toHaveText('Mapa de viajes')
  await button(page, 'Cerrar').tap()
  await expect(title(page)).toHaveText('Viajes')
})

test('a new phone recovers the trips and the countries from the copy', async ({ page, browser, baseURL }) => {
  await openWith(page, [], [], [ITALY, PORTUGAL])
  await tab(page, 'Viajes').tap()
  await part(page, 'Países').tap()
  await button(page, 'Francia, visitado').tap()
  await expect(button(page, 'Francia, visitado')).toHaveAttribute('aria-pressed', 'true')
  await tab(page, 'Ajustes').tap()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Crear una copia').tap()])
  await expect(page.getByText('Copia creada con 2 viajes y 1 país marcado.')).toBeVisible()
  const copy = await readFile(await download.path())

  const context = await browser.newContext({ baseURL })
  const phone = await context.newPage()
  await phone.goto('./')
  await tab(phone, 'Ajustes').tap()
  await phone.getByLabel('Archivo de la copia').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: copy })
  await expect(phone.getByRole('definition').nth(1)).toHaveText('0 sitios, 2 viajes y 1 país marcado')
  phone.once('dialog', (dialog) => { void dialog.accept() })
  await button(phone, 'Reemplazar todo').tap()
  await expect(phone.getByText('Copia restaurada.')).toBeVisible()

  expect(await readDatabase(phone)).toEqual(await readDatabase(page))
  await context.close()
})

test('long texts and many cities fit the screen', async ({ page }) => {
  const long = 'larguísimo'.repeat(12)
  const cities = Array.from({ length: 30 }, (_, i) => ({ ...ROME, name: `${i ? 'Ciudad' : long} ${String(i)}` }))
  await openWith(page, [], [], [{ ...ITALY, cities, countries: ['IT', 'GS', 'CD', 'VC'] }, { ...PORTUGAL, name: long }])
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth
    + [...document.querySelectorAll('main, .place-list')].reduce((sum, box) => sum + box.scrollWidth - box.clientWidth, 0))

  await tab(page, 'Viajes').tap()
  for (const name of ['Resumen', 'Viajes', 'Países']) {
    await part(page, name).tap()
    expect(await overflow()).toBe(0)
  }
  await page.getByLabel('Buscar un país').fill('san vicente')
  await rows(page).getByRole('button').last().tap()
  await expect(title(page)).toHaveText('San Vicente y las Granadinas')
  expect(await overflow()).toBe(0)
  await button(page, 'Países').tap()

  await part(page, 'Viajes').tap()
  await rows(page).first().getByRole('button').tap()
  expect(await overflow()).toBe(0)
  await button(page, 'Borrar viaje').scrollIntoViewIfNeeded()
  await expect(button(page, 'Borrar viaje')).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Guardar')).toBeInViewport({ ratio: 1 })
  await button(page, 'Añadir ciudad o país').tap()
  expect(await overflow()).toBe(0)
})

test('with 1,000 trips nothing is slow, nor the search of cities', { tag: '@speed' }, async ({ page }) => {
  // Safari for Windows needs 15 seconds only to save them.
  test.slow()
  await openWith(page, [], [], Array.from({ length: 1000 }, (_, i) => ({
    ...ITALY, name: `Viaje ${String(i)}`, dates: { start: String(1950 + (i % 75)), end: String(1950 + (i % 75)) },
    countries: ['IT', 'FR', 'JP', 'PT'].slice(0, 1 + (i % 4)),
  })))
  /** Milliseconds from doing something until this many rows are drawn. */
  const measure = (action: { press: string } | { label: string; text: string }, count: number) =>
    page.evaluate(({ step, expected }) => new Promise<number>((resolve) => {
      const start = performance.now()
      if ('press' in step) {
        [...document.querySelectorAll<HTMLElement>('main button, nav button')].find((element) => element.textContent === step.press)?.click()
      } else {
        const box = document.querySelector(`[aria-label="${step.label}"]`)
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(box, step.text)
        box?.dispatchEvent(new Event('input', { bubbles: true }))
      }
      const check = () => {
        if (document.querySelectorAll('li').length === expected) resolve(performance.now() - start)
        else requestAnimationFrame(check)
      }
      requestAnimationFrame(check)
    }), { step: action, expected: count })

  const times: Record<string, number> = {}
  // Its rows are the six continents.
  times.summary = await measure({ press: 'Viajes' }, 6)
  await expect(world(page)).toBeVisible()
  await part(page, 'Viajes').tap()
  await expect(rows(page)).toHaveCount(1000)
  times.search = await measure({ label: 'Buscar en tus viajes', text: 'viaje 77' }, 19)
  await part(page, 'Países').tap()
  times.countries = await measure({ label: 'Buscar un país', text: 'italia' }, 1)

  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad o país').tap()
  await expect(page.getByText('Abriendo la lista de ciudades...')).toBeHidden()
  for (const text of ['m', 'ma', 'mad']) times[`cities ${text}`] = await measure({ label: 'Ciudad o país', text }, 20)
  for (const [name, time] of Object.entries(times)) {
    test.info().annotations.push({ type: name, description: `${String(Math.round(time))} ms` })
  }

  for (const time of Object.values(times)) expect(time).toBeLessThan(1000)
})
