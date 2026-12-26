import { expect, test, type Page } from '../test'
import { ALFIL, ALFIL_FAR, photonAnswer } from '../../fixtures/photon'
import { fakeMap, isOfMap } from '../fakeMap'
import { fakeSearch } from '../fakeSearch'
import { locationOf, searchBox, searchLocation } from '../newPlace'
import { openWith } from '../openWith'

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')

test.describe('with permission', () => {
  test.use({ permissions: ['geolocation'], geolocation: { latitude: 40.41312, longitude: -3.70456 } })

  test('finds a place by its name, saves it, and sends only the text and the zone', async ({ page }) => {
    const calls = await fakeSearch(page, photonAnswer(ALFIL_FAR, { ...ALFIL, osm_key: 'amenity', osm_value: 'cafe' }))
    await openWith(page, [{ name: 'Sitio guardado', notes: 'Nota privada', location: { lat: 40.41, lng: -3.7 } }])
    await expect(title(page)).toHaveText('Cerca de ti')
    await button(page, 'Añadir sitio').tap()
    await searchBox(page).fill('Café Alfil')
    expect(calls).toEqual([])

    await button(page, 'Buscar').tap()

    await expect(rows(page)).toHaveText([
      'Café AlfilOtro lugar · Andalucía, España357 km', 'Café AlfilCafé · Calle Inventada 3, Madrid, España520 m',
    ])
    expect(calls).toEqual([
      'https://photon.komoot.io/api/?q=Caf%C3%A9+Alfil&limit=10&lang=default&lat=40.4&lon=-3.7',
    ])

    await rows(page).nth(1).getByRole('button').tap()
    await expect(title(page)).toHaveText('Añadir sitio')
    await expect(page.getByLabel('Nombre')).toHaveValue('Café Alfil')
    await expect(button(page, 'Café')).toHaveAttribute('aria-pressed', 'true')
    await expect(locationOf(page)).toContainText('Calle Inventada 3, Madrid, España A 520 m de ti')
    await expect(page.getByRole('group', { name: 'Mapa de la ubicación' }).locator('.pin')).toBeInViewport({ ratio: 1 })
    await page.getByLabel('Nombre').fill('Mi café')
    await button(page, 'Más detalles').tap()
    await page.getByLabel('Notas').fill('Otra nota privada')
    await button(page, 'Guardar').tap()

    await expect(title(page)).toHaveText('Mi café')
    await page.reload()
    await expect(rows(page).filter({ hasText: 'Mi café' })).toHaveText('Mi caféCafé520 mPendiente')
    expect(calls).toHaveLength(1)
  })
})

test('adds a place only by searching it, with the name that was found', async ({ page }) => {
  await fakeSearch(page, photonAnswer(ALFIL))
  await page.goto('./')
  await button(page, 'Añadir sitio').tap()
  await searchLocation(page, 'alfil')
  await rows(page).getByRole('button').tap()
  await expect(page.getByLabel('Nombre')).toHaveValue('Café Alfil')
  await button(page, 'Guardar').tap()

  await expect(title(page)).toHaveText('Café Alfil')
})

test('changes the location of a saved place', async ({ page }) => {
  const calls = await fakeSearch(page, photonAnswer(ALFIL))
  await openWith(page, [{ name: 'Café Alfil', location: { lat: 1, lng: 1 }, rating: 4 }])
  await rows(page).getByRole('button').tap()
  await button(page, 'Editar').tap()
  await button(page, 'Cambiar la ubicación').tap()
  await searchLocation(page, 'Café Alfil')
  await rows(page).getByRole('button').tap()
  await button(page, 'Guardar').tap()

  await expect(title(page)).toHaveText('Café Alfil')
  await expect(page.getByRole('link', { name: 'Cómo llegar' }))
    .toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=40.41%2C+-3.7')
  await expect(button(page, '4 de 5')).toHaveAttribute('aria-pressed', 'true')
  // Without permission there is no zone to send.
  expect(calls).toEqual(['https://photon.komoot.io/api/?q=Caf%C3%A9+Alfil&limit=10&lang=default'])
})

test('explains that there are no results and that the service fails, and the place can still be saved', async ({ page }) => {
  await fakeSearch(page, photonAnswer())
  await page.goto('./')
  await button(page, 'Añadir sitio').tap()
  await searchLocation(page, 'Café Alfil')
  await expect(page.getByText('No hay resultados.')).toBeVisible()

  await fakeSearch(page, {}, 503)
  await button(page, 'Buscar').tap()
  await expect(page.getByText('El buscador no responde.')).toBeVisible()

  await button(page, 'Guardar «Café Alfil» sin ubicación').tap()
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Café Alfil')
})

test('long results fit the screen, and the last one can be reached', async ({ page }) => {
  const long = { ...ALFIL, name: 'larguísimo'.repeat(12), street: 'x'.repeat(80) }
  await fakeSearch(page, photonAnswer(...Array.from({ length: 9 }, () => long), ALFIL))
  await page.goto('./')
  await button(page, 'Añadir sitio').tap()
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth
    + [...document.querySelectorAll('main')].reduce((sum, main) => sum + main.scrollWidth - main.clientWidth, 0))
  await searchLocation(page, 'x'.repeat(200))
  await expect(rows(page)).toHaveCount(10)
  expect(await overflow()).toBe(0)
  await button(page, /^Guardar «x+» sin ubicación$/).scrollIntoViewIfNeeded()
  await expect(button(page, /^Guardar «x+» sin ubicación$/)).toBeInViewport({ ratio: 0.99 })

  await rows(page).first().getByRole('button').tap()
  await expect(locationOf(page)).toBeVisible()
  expect(await overflow()).toBe(0)
})

test('the map of a location only asks for the drawing of its zone, and the form works if it fails', async ({ page }) => {
  const calls = await fakeMap(page)
  const map = page.getByRole('group', { name: 'Mapa de la ubicación' })
  await openWith(page, [{ name: 'Café Alfil', location: { lat: 40.41, lng: -3.7 } }])
  await rows(page).getByRole('button').tap()
  await button(page, 'Editar').tap()
  await expect(map.locator('.pin')).toBeInViewport({ ratio: 1 })
  await expect.poll(() => calls.some((call) => call.includes('/invented/'))).toBe(true)
  // Neither the exact point nor the name are in the addresses, and the pieces are not of a single street.
  for (const call of calls) expect(call).toMatch(/openfreemap\.org\/(styles\/bright|invented\/([0-9]|1[0-4])\/\d+\/\d+\.png)$/)

  await page.unrouteAll()
  await page.route(isOfMap, (route) => route.fulfill({ status: 503 }))
  await button(page, 'Cancelar').tap()
  await button(page, 'Editar').tap()
  await expect(locationOf(page)).toBeVisible()
  await expect(map).toHaveCount(0)
  await page.getByLabel('Nombre').fill('Café Luna')
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Café Luna')
})

test('a place that is already saved opens from the search', async ({ page }) => {
  await fakeSearch(page, photonAnswer(ALFIL_FAR))
  await openWith(page, [{ name: 'Club Alfil', location: { lat: 40.41, lng: -3.7 } }, { name: 'Museo' }])
  await button(page, 'Añadir sitio').tap()
  await searchLocation(page, 'alfil')
  await expect(rows(page)).toHaveText(['Club AlfilOtrosPendiente', 'Café AlfilOtro lugar · Andalucía, España'])
  await rows(page).first().getByRole('button').tap()

  await expect(title(page)).toHaveText('Club Alfil')
  await button(page, 'Sitios').tap()
  await expect(rows(page)).toHaveCount(2)
})
