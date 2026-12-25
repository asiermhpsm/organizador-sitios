import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { COUNTRIES } from '../../../src/domain/countries'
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
  await button(page, 'Añadir ciudad, país o lugar').tap()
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
  await expect(rows(page)).toHaveText(['Portugal 🇵🇹'])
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
  await page.getByLabel('Nombre del viaje').fill('Cerezos')
  await button(page, 'Guardar y añadir otro').tap()
  await expect(page.getByText('Guardado: Cerezos.')).toBeInViewport()

  await choose(page, 'portugal')
  await button(page, 'Año').tap()
  await page.getByLabel('Año del viaje').fill('2018')
  await button(page, 'Guardar').tap()

  await expect(rows(page)).toHaveText([
    'Florencia y Roma 🇮🇹Italia · 5 al 10 oct · 6 días', 'Cerezos 🇯🇵Japón · abril', 'Portugal 🇵🇹',
  ])
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['2025', '2019', '2018'])
  await page.reload()

  await tab(page, 'Viajes').tap()
  await expect(page.getByText('3 países')).toBeVisible()
  await expect(page.getByRole('definition')).toHaveText(['2', '3', '3', '6', 'Florencia', 'Portugal, 2018'])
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
  await expect(title(page)).toHaveText('Roma')
  await button(page, 'Editar').tap()
  await expect(title(page)).toHaveText('Editar viaje')
  await expect(page.getByLabel('Ida')).toHaveValue('2025-10-05')

  await page.getByLabel('Vuelta').fill('2025-10-01')
  await button(page, 'Guardar').tap()
  await expect(page.getByText('La vuelta no puede ser anterior a la ida.')).toBeVisible()
  await expect(page.getByLabel('Vuelta')).toBeFocused()

  await page.getByLabel('Vuelta').fill('2025-10-12')
  await button(page, 'Guardar').tap()
  await expect(page.getByText('Italia · 5 al 12 de octubre de 2025 · 8 días')).toBeVisible()
  await button(page, 'Viajes').tap()
  await expect(rows(page).first()).toHaveText('Roma 🇮🇹Italia · 5 al 12 oct · 8 días')

  await rows(page).first().getByRole('button').tap()
  await button(page, 'Editar').tap()
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Borrar viaje').tap()
  await expect(rows(page)).toHaveText(['Portugal 🇵🇹'])
})

test('a trip with many cities is short in the list until it gets a name', async ({ page }) => {
  const cities = ['Roma', 'Siena', 'Pisa', 'Lucca'].map((name) => ({ ...ROME, name }))
  await openWith(page, [], [], [{ ...ITALY, countries: ['IT', 'VA'], cities }])
  await tab(page, 'Viajes').tap()
  await part(page, 'Viajes').tap()
  await expect(rows(page)).toHaveText(['Roma y 3 ciudades más 🇮🇹🇻🇦Italia y Ciudad del Vaticano · 5 al 10 oct · 6 días'])

  await rows(page).getByRole('button').tap()
  await expect(page.getByRole('definition')).toHaveText(['Roma, Siena, Pisa y Lucca'])
  await button(page, 'Editar').tap()
  await page.getByLabel('Nombre del viaje').fill('Ruta por la Toscana')
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Ruta por la Toscana')
  await page.reload()

  await tab(page, 'Viajes').tap()
  await part(page, 'Viajes').tap()
  await expect(rows(page)).toHaveText(['Ruta por la Toscana 🇮🇹🇻🇦Italia y Ciudad del Vaticano · 5 al 10 oct · 6 días'])
  expect(await readDatabase(page)).toMatchObject({ trips: [{ name: 'Ruta por la Toscana', cities, countries: ['IT', 'VA'] }] })
})

test('a town that is not in the list is found on the Internet', async ({ page }) => {
  const calls = await fakeSearch(page, photonAnswer(
    { name: 'Aldea Inventada', country: 'España', lat: 40.01, lng: -3.02, osm_key: 'place', osm_value: 'village', type: 'city' },
  ))
  await page.goto('./')
  await tab(page, 'Viajes').tap()
  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad, país o lugar').tap()
  await page.getByLabel('Ciudad o país').fill('aldea inventada')
  await button(page, 'No está: buscar por internet o con un Plus Code').tap()
  expect(calls).toEqual([])
  await button(page, 'Buscar').tap()
  await rows(page).getByRole('button').tap()
  await button(page, 'Hecho').tap()
  await button(page, 'No lo sé').tap()
  await button(page, 'Guardar').tap()

  await expect(rows(page)).toHaveText(['Aldea Inventada 🇪🇸España'])
  expect(calls).toEqual(['https://photon.komoot.io/api/?q=aldea+inventada&limit=10&lang=default'])
  expect(await readDatabase(page)).toMatchObject({
    trips: [{ countries: ['ES'], cities: [{ name: 'Aldea Inventada', country: 'ES', location: { lat: 40.01, lng: -3.02 } }] }],
  })
  await button(page, 'Resumen').tap()
  await expect(page.getByText('Otros lugares')).toHaveCount(0)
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
  await expect(title(page)).toHaveText('Roma')
  await button(page, 'País').tap()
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

const TRATTORIA = { name: 'Trattoria', categoryId: 'restaurant', location: { lat: 41.9, lng: 12.48 } }

test('the places of a trip become visited, and a deleted one leaves the trip', async ({ page }) => {
  await openWith(page, [TRATTORIA, { name: 'Café Alfil', categoryId: 'cafe' }], [], [ITALY, PORTUGAL])
  await tab(page, 'Viajes').tap()
  await part(page, 'Viajes').tap()
  await rows(page).first().getByRole('button').tap()
  await button(page, 'Añadir sitios').tap()
  await expect(rows(page)).toHaveText(['TrattoriaRestaurante · a 1,1 km de Roma', 'Café AlfilCafé'])
  await rows(page).first().getByRole('button').tap()
  await rows(page).last().getByRole('button').tap()
  await button(page, 'Guardar').tap()
  await expect(rows(page)).toHaveText(['TrattoriaRestauranteVisitado', 'Café AlfilCaféVisitado'])
  await page.reload()

  // From the list of places, one of them leads to the trip and back.
  await rows(page).filter({ hasText: 'Trattoria' }).getByRole('button').tap()
  await rows(page).filter({ hasText: 'Roma' }).getByRole('button').tap()
  await expect(title(page)).toHaveText('Roma')
  await button(page, 'Sitio').tap()
  await button(page, 'Editar').tap()
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Borrar sitio').tap()
  await expect(rows(page)).toHaveText(['Café AlfilCaféVisitado'])

  expect(await readDatabase(page)).toMatchObject({
    places: [{ name: 'Café Alfil', visited: true }], trips: [{ placeIds: ['1'] }, { countries: ['PT'] }],
  })
})

test('the farthest city is known once the user says where home is, also in a new phone', async ({ page, browser, baseURL }) => {
  await openWith(page, [], [], [ITALY, { countries: ['JP'], cities: [{ name: 'Tokio', country: 'JP', location: { lat: 35.69, lng: 139.69 } }] }])
  await tab(page, 'Viajes').tap()
  await button(page, 'Elegir mi ciudad para saber lo más lejos de casa').tap()
  await page.getByLabel('Ciudad').fill('madrid')
  await rows(page).first().getByRole('button').tap()
  await expect(page.getByText(/^Tokio, 10\.7\d\d km$/)).toBeVisible()
  await tab(page, 'Ajustes').tap()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Crear una copia').tap()])
  const copy = await readFile(await download.path())

  const context = await browser.newContext({ baseURL })
  const phone = await context.newPage()
  await phone.goto('./')
  await tab(phone, 'Ajustes').tap()
  await phone.getByLabel('Archivo de la copia').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: copy })
  await button(phone, 'Mezclar con lo que tengo').tap()
  await tab(phone, 'Viajes').tap()
  await expect(button(phone, 'Cambiar mi ciudad (Madrid)')).toBeVisible()
  await context.close()
})

test('the map by years paints the new countries in red and those of before in a lighter one', async ({ page }) => {
  await openWith(page, [], [], [
    { countries: ['IT'], dates: { start: '2018', end: '2018' } }, { countries: ['JP'], dates: { start: '2020', end: '2020' } },
    { countries: ['MX'] },
  ])
  await tab(page, 'Viajes').tap()
  await button(page, 'Ampliar').tap()
  await button(page, 'Por años').tap()
  await expect(page.getByText('Nuevo: Japón')).toBeVisible()
  await expect(page.getByText('México no sale porque no tiene fecha.')).toBeInViewport({ ratio: 1 })
  // The map is now smaller, so Italy is in the same place from its centre.
  await expect.poll(() => colourAt(page, ITALY_AT.x, ITALY_AT.y)).toEqual([230, 164, 169])

  await button(page, 'Reproducir').tap()
  await expect(page.getByLabel('Año')).toHaveValue('2018')
  await expect.poll(() => colourAt(page, ITALY_AT.x, ITALY_AT.y)).toEqual(RED)
  // It reaches the last year on its own.
  await expect(page.getByLabel('Año')).toHaveValue('2020')
  await expect(button(page, 'Reproducir')).toBeVisible()

  await page.getByLabel('Año').fill('2019')
  await expect(page.getByText('Ningún país nuevo')).toBeVisible()
  await button(page, 'Todos').tap()
  await expect.poll(() => colourAt(page, ITALY_AT.x, ITALY_AT.y)).toEqual(RED)
})

test('long texts and many cities fit the screen', async ({ page }) => {
  const long = 'larguísimo'.repeat(12)
  const cities = Array.from({ length: 30 }, (_, i) => ({ ...ROME, name: `${i ? 'Ciudad' : long} ${String(i)}` }))
  await openWith(page, [{ name: long, location: ROME.location }], [], [
    { ...ITALY, cities, countries: ['IT', 'GS', 'CD', 'VC'], placeIds: ['0'] }, { ...PORTUGAL, name: long },
    { countries: COUNTRIES.slice(0, 60).map(({ code }) => code), name: 'Vuelta al mundo' },
  ])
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

  await part(page, 'Resumen').tap()
  await button(page, 'Ampliar').tap()
  await button(page, 'Por años').tap()
  expect(await overflow()).toBe(0)
  await expect(button(page, 'Reproducir')).toBeInViewport({ ratio: 1 })
  await button(page, 'Cerrar').tap()

  await part(page, 'Viajes').tap()
  await rows(page).first().getByRole('button').tap()
  expect(await overflow()).toBe(0)
  await button(page, 'Añadir o quitar sitios').tap()
  expect(await overflow()).toBe(0)
  await button(page, 'Cancelar').tap()
  await rows(page).getByRole('button').tap()
  await expect(page.getByText('Viajes en los que lo visitaste')).toBeVisible()
  expect(await overflow()).toBe(0)
  await button(page, 'Viaje').tap()
  await button(page, 'Editar').tap()
  expect(await overflow()).toBe(0)
  await button(page, 'Borrar viaje').scrollIntoViewIfNeeded()
  await expect(button(page, 'Borrar viaje')).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Guardar')).toBeInViewport({ ratio: 1 })
  await button(page, 'Añadir ciudad, país o lugar').tap()
  expect(await overflow()).toBe(0)
})

/** Milliseconds from doing something until this many rows, or this text, are drawn. */
function measure(page: Page, action: { press: string } | { label: string; text: string }, expected: number | string) {
  return page.evaluate(({ step, awaited }) => new Promise<number>((resolve) => {
    const start = performance.now()
    if ('press' in step) {
      [...document.querySelectorAll<HTMLElement>('main button, nav button')].find((element) => element.textContent === step.press)?.click()
    } else {
      const box = document.querySelector(`[aria-label="${step.label}"]`)
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(box, step.text)
      box?.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const isDrawn = () => (typeof awaited === 'string'
      ? document.body.textContent.includes(awaited)
      : document.querySelectorAll('li').length === awaited)
    const check = () => {
      if (isDrawn()) resolve(performance.now() - start)
      else requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  }), { step: action, awaited: expected })
}

/** Writes the times in the report and checks that none of them is noticed. */
function expectFast(times: Record<string, number>): void {
  for (const [name, time] of Object.entries(times)) {
    test.info().annotations.push({ type: name, description: `${String(Math.round(time))} ms` })
  }
  for (const time of Object.values(times)) expect(time).toBeLessThan(1000)
}

test('with 1,000 trips nothing is slow, nor the search of cities, nor the years of the map', { tag: '@speed' }, async ({ page }) => {
  // Safari for Windows needs 15 seconds only to save them.
  test.slow()
  await openWith(page, [], [], Array.from({ length: 1000 }, (_, i) => ({
    ...ITALY, name: `Viaje ${String(i)}`, dates: { start: String(1950 + (i % 75)), end: String(1950 + (i % 75)) },
    countries: ['IT', 'FR', 'JP', 'PT'].slice(0, 1 + (i % 4)),
  })))
  const times: Record<string, number> = {}
  // Its rows are the six continents, Spain and the picture to share.
  times.summary = await measure(page, { press: 'Viajes' }, 8)
  await expect(world(page)).toBeVisible()
  await button(page, 'Ampliar').tap()
  times.years = await measure(page, { press: 'Por años' }, 'hasta entonces')
  await button(page, 'Cerrar').tap()
  await part(page, 'Viajes').tap()
  await expect(rows(page)).toHaveCount(1000)
  times.search = await measure(page, { label: 'Buscar en tus viajes', text: 'viaje 77' }, 19)
  await part(page, 'Países').tap()
  times.countries = await measure(page, { label: 'Buscar un país', text: 'italia' }, 1)

  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad, país o lugar').tap()
  await expect(page.getByText('Abriendo la lista de ciudades...')).toBeHidden()
  for (const text of ['m', 'ma', 'mad']) times[`cities ${text}`] = await measure(page, { label: 'Ciudad o país', text }, 20)

  expectFast(times)
})

test('with trips to 1,000 towns of Spain, finding their provinces and drawing the picture are not slow', { tag: '@speed' }, async ({ page }) => {
  test.slow()
  // Without their province, as those found on the Internet: all of them have to be looked for on the map.
  await openWith(page, [], [], Array.from({ length: 1000 }, (_, i) => ({
    countries: ['ES'], cities: [{ name: `Pueblo ${String(i)}`, country: 'ES', location: { lat: 37.5 + (i % 50) / 10, lng: -6 + i / 200 } }],
  })))
  const times: Record<string, number> = {}
  times.summary = await measure(page, { press: 'Viajes' }, 'España por provincias')
  const link = await page.getByRole('button', { name: /^España por provincias/ }).textContent()
  times.spain = await measure(page, { press: link ?? '' }, 'Andalucía')
  await button(page, 'Resumen').tap()
  await button(page, 'Imagen para compartir').tap()
  const start = Date.now()
  await expect(page.getByRole('img', { name: /^Mapa del mundo con/ })).toBeVisible()
  times.picture = Date.now() - start

  expectFast(times)
})

test('with 1,000 places nothing is slow when choosing those of a trip', { tag: '@speed' }, async ({ page }) => {
  test.slow()
  await openWith(page, Array.from({ length: 1000 }, (_, i) => ({
    name: `Sitio ${String(i)}`, location: { lat: 41 + (i % 100) / 100, lng: 12 + i / 1000 },
  })), [], [{ ...ITALY, cities: Array.from({ length: 10 }, (_, i) => ({ ...ROME, name: `Ciudad ${String(i)}` })) }])
  await tab(page, 'Viajes').tap()
  await part(page, 'Viajes').tap()
  await rows(page).first().getByRole('button').tap()

  expectFast({
    open: await measure(page, { press: 'Añadir sitios' }, 1000),
    search: await measure(page, { label: 'Buscar en tus sitios', text: 'sitio 77' }, 19),
  })
})
