import { expect, test, type Page } from '../test'
import { photonAnswer } from '../../fixtures/photon'
import { fakeSearch } from '../fakeSearch'
import { readDatabase } from '../oldDatabase'
import { locationOf, searchBox, searchLocation, shopOf } from '../newPlace'
import { openWith } from '../openWith'
import { paste } from '../paste'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')
const VILLAGE = { osm_key: 'place', osm_value: 'village', type: 'city' }

test.describe('with permission', () => {
  test.use({ permissions: ['geolocation'], geolocation: { latitude: 40.4138, longitude: -3.7063 } })

  test('a pasted code gives the location of a place without the Internet', async ({ page }) => {
    const calls = await fakeSearch(page, {})
    await openWith(page, [{ name: 'Sitio guardado', location: { lat: 40.41, lng: -3.7 } }])
    await expect(title(page)).toHaveText('Cerca de ti')
    await button(page, 'Añadir sitio').tap()

    await paste(page, 'Nombre o Plus Code', 'C875+G4 Madrid')

    await expect(locationOf(page)).toContainText('Plus Code de Madrid, España A 1,2 km de ti')
    await page.getByLabel('Nombre').fill('Museo Inventado')
    await button(page, 'Guardar').tap()
    await expect(title(page)).toHaveText('Museo Inventado')
    await page.reload()
    await expect(rows(page).filter({ hasText: 'Museo Inventado' })).toHaveText('Museo InventadoOtros1,2 kmPendiente')
    expect(calls).toEqual([])
  })

  test('a place that is not found is looked for in Google Maps, and its code is brought with only one button', async ({ page, context }) => {
    // Google is not contacted: only the address matters.
    await context.route(/google\.com/, (route) => route.fulfill({ body: 'Google Maps' }))
    // The clipboard cannot be read in the tests without a window of the browser asking for permission.
    await page.addInitScript(() => {
      Object.defineProperty(navigator.clipboard, 'readText', { value: () => Promise.resolve('C875+G4 Madrid, España\n') })
    })
    await fakeSearch(page, photonAnswer())
    await page.goto('./')
    await button(page, 'Añadir sitio').tap()
    await searchLocation(page, 'Museo Inventado')
    const opened = context.waitForEvent('page')
    await page.getByRole('link', { name: /^Buscar «Museo Inventado» en Google Maps/ }).tap()
    const maps = await opened
    await maps.waitForURL('https://www.google.com/maps/search/?api=1&query=Museo+Inventado')
    await maps.close()

    await button(page, 'Pegar').tap()

    await expect(locationOf(page)).toContainText('Plus Code de Madrid, España A 1,2 km de ti')
    await expect(page.getByLabel('Nombre')).toHaveValue('Museo Inventado')
    await button(page, 'Guardar').tap()
    await expect(title(page)).toHaveText('Museo Inventado')
    expect(await readDatabase(page)).toMatchObject({ places: [{ name: 'Museo Inventado', location: { lat: 40.413812, lng: -3.692188 } }] })
  })

  test('a code written by hand is read when searching', async ({ page }) => {
    await page.goto('./')
    await button(page, 'Añadir sitio').tap()
    await searchBox(page).pressSequentially('c875+g4 madrid')
    await button(page, 'Buscar').tap()
    await expect(locationOf(page)).toContainText('Plus Code de Madrid, España')
    await page.getByLabel('Nombre').fill('Bar Inventado')
    await button(page, 'Guardar').tap()

    await expect(title(page)).toHaveText('Bar Inventado')
    expect(await readDatabase(page)).toMatchObject({ places: [{ location: { lat: 40.413812, lng: -3.692188 } }] })
  })
})

test('the city of a code can be changed, and only the name of the town leaves the phone', async ({ page }) => {
  const calls = await fakeSearch(page, photonAnswer({ name: 'Madrid', state: 'Aragón', country: 'España', lat: 41.5, lng: -0.9, ...VILLAGE }))
  await page.goto('./')
  await button(page, 'Añadir sitio').tap()
  await paste(page, 'Nombre o Plus Code', 'C875+G4 Madrid, España')
  await expect(locationOf(page)).toContainText('Plus Code de Madrid, España')
  await button(page, 'Cambiar de ciudad').tap()
  expect(calls).toEqual([])

  await button(page, 'Buscar otra por internet').tap()
  await button(page, 'Madrid, Aragón, España').tap()

  await expect(locationOf(page)).toContainText('Plus Code de Madrid, Aragón, España')
  await page.getByLabel('Nombre').fill('Bar Inventado')
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Bar Inventado')
  expect(await readDatabase(page)).toMatchObject({ places: [{ location: { lat: 41.413812, lng: -0.692188 } }] })
  expect(calls).toEqual(['https://photon.komoot.io/api/?q=Madrid%2C+Espa%C3%B1a&limit=10&lang=default&osm_tag=place'])
})

test('the shop of an idea can have a code', async ({ page }) => {
  await page.goto('./')
  await button(page, 'Ideas').tap()
  await button(page, 'Añadir idea').tap()
  await page.getByLabel('Nombre').fill('Libro')
  await button(page, 'Añadir tienda').tap()
  await paste(page, 'Nombre o Plus Code', 'C875+G4 Madrid, España')
  await expect(shopOf(page)).toContainText('Plus Code de Madrid, España')
  await page.getByLabel('Nombre de la tienda').fill('El Peón')
  await button(page, 'Guardar').tap()

  await expect(title(page)).toHaveText('Libro')
  expect(await readDatabase(page)).toMatchObject({ ideas: [{ shop: 'El Peón', location: { lat: 40.413812, lng: -3.692188 } }] })
})

test('a place of a trip that is not found is looked for in Google Maps, and its code comes back with its name', async ({ page, context }) => {
  // Google is not contacted: only the address matters.
  await context.route(/google\.com/, (route) => route.fulfill({ body: 'Google Maps' }))
  // The clipboard cannot be read in the tests without a window of the browser asking for permission.
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, 'readText', { value: () => Promise.resolve('C875+G4 Roma, Italia\n') })
  })
  await fakeSearch(page, photonAnswer())
  await page.goto('./')
  await button(page, 'Viajes').tap()
  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad, país o lugar').tap()
  await page.getByLabel('Lugar o Plus Code').fill('Mirador Inventado')
  await button(page, 'Buscar').tap()
  const opened = context.waitForEvent('page')
  await page.getByRole('link', { name: /^Buscar «Mirador Inventado» en Google Maps/ }).tap()
  const maps = await opened
  await maps.waitForURL('https://www.google.com/maps/search/?api=1&query=Mirador+Inventado')
  await maps.close()

  await button(page, 'Pegar').tap()

  await expect(page.getByLabel('Nombre del lugar')).toHaveValue('Mirador Inventado')
  await button(page, 'Añadir al viaje').tap()
  await expect(button(page, 'Quitar Mirador Inventado, Italia')).toBeVisible()
})

test('a trip can have places that are not towns, found by their name or with their code', async ({ page }) => {
  const calls = await fakeSearch(page, photonAnswer(
    { name: 'Cascada Inventada', country: 'Italia', countrycode: 'IT', lat: 42.01, lng: 13.01, type: 'other', osm_key: 'waterway', osm_value: 'waterfall' },
  ))
  await page.goto('./')
  await button(page, 'Viajes').tap()
  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad, país o lugar').tap()
  await page.getByLabel('Lugar o Plus Code').fill('roma')
  await rows(page).first().getByRole('button').tap()

  await page.getByLabel('Lugar o Plus Code').fill('cascada inventada')
  await button(page, 'Buscar').tap()
  await expect(rows(page)).toHaveText(['Cascada InventadaCascada · Italia'])
  await rows(page).getByRole('button').tap()

  // A pasted one needs nothing else.
  await paste(page, 'Lugar o Plus Code', 'C875+G4 Roma, Italia')
  await expect(page.getByText('Plus Code de Roma, Italia')).toBeVisible()
  await page.getByLabel('Nombre del lugar').fill('Mirador Inventado')
  await button(page, 'Añadir al viaje').tap()
  await expect(button(page, 'Quitar Mirador Inventado, Italia')).toBeVisible()
  await button(page, 'Hecho').tap()
  await button(page, 'No lo sé').tap()
  await button(page, 'Guardar').tap()
  await expect(rows(page)).toHaveText(['Roma y 2 lugares más 🇮🇹Italia'])
  await page.reload()

  await button(page, 'Viajes').tap()
  await expect(page.locator('dl > div').filter({ hasText: 'Ciudades' })).toHaveText('Ciudades1')
  await expect(page.locator('dl > div').filter({ hasText: 'Otros lugares' })).toHaveText('Otros lugares2')
  await page.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name: 'Viajes' }).tap()
  await rows(page).getByRole('button').tap()
  await expect(page.getByRole('definition')).toHaveText(['Roma', 'Cascada Inventada y Mirador Inventado'])
  // The code never leaves the phone.
  expect(calls).toEqual(['https://photon.komoot.io/api/?q=cascada+inventada&limit=10&lang=default'])
})
