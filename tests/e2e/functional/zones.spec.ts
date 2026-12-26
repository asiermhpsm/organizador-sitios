import { expect, test, type Page } from '../test'
import { photonAnswer } from '../../fixtures/photon'
import { fakeMap } from '../fakeMap'
import { fakeSearch } from '../fakeSearch'
import { openWith } from '../openWith'

test.use({ permissions: ['geolocation'], geolocation: { latitude: 40.413, longitude: -3.7 } })

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')
const box = (page: Page) => page.getByLabel('Ciudad, barrio o dirección')

/** Chooses the city of Spain among those with that name. */
async function chooseToledo(page: Page): Promise<void> {
  await box(page).fill('toledo')
  await rows(page).filter({ hasText: 'España' }).first().getByRole('button').tap()
}

const PLACES = [
  { name: 'Café Alfil', categoryId: 'cafe', location: { lat: 40.41, lng: -3.7, label: 'Calle Inventada, 3' }, notes: 'Mejor sin Luis' },
  { name: 'Bar Torre', categoryId: 'bar', location: { lat: 39.87, lng: -4.02 } },
]
const HERE = ['Café AlfilCafé330 mPendiente', 'Bar TorreBar66 kmPendiente']

test('the title opens the search of another zone, and the gesture to go back closes it', async ({ page }) => {
  await openWith(page, PLACES)
  await expect(rows(page)).toHaveText(HERE)
  // The whole title can be pressed, not only its arrow.
  const { x, y, height } = await title(page).boundingBox() ?? { x: 0, y: 0, height: 0 }
  await page.touchscreen.tap(x + 10, y + height / 2)
  await expect(title(page)).toHaveText('Otra zona')
  await page.evaluate(() => { history.back() })
  await expect(title(page)).toHaveText('Cerca de ti')

  await button(page, 'Elegir otra zona').tap()
  await chooseToledo(page)

  await expect(title(page)).toHaveText('Cerca de Toledo')
  await expect(rows(page).first()).toHaveText(/^Bar TorreBar(\d+ m|\d,\d km)Pendiente$/)
  await rows(page).first().getByRole('button').tap()
  await expect(page.getByText(/^Bar · a .* de Toledo$/)).toBeVisible()
  await button(page, 'Sitios').tap()

  await button(page, 'Volver a mi ubicación').tap()
  await expect(rows(page)).toHaveText(HERE)
})

test('a neighbourhood is found on the Internet around the user, and is forgotten when the app opens again', async ({ page }) => {
  const calls = await fakeSearch(page, photonAnswer({
    name: 'Barrio Inventado', city: 'Toledo', country: 'España', lat: 39.86, lng: -4.02, osm_key: 'place', osm_value: 'neighbourhood',
  }))
  await openWith(page, PLACES)
  await expect(rows(page)).toHaveText(HERE)
  await button(page, 'Elegir otra zona').tap()
  await box(page).fill('barrio inventado')
  expect(calls).toEqual([])
  await button(page, 'Buscar').tap()
  await rows(page).getByRole('button').tap()

  await expect(page.getByText('Distancias desde Barrio Inventado, Toledo, España')).toBeVisible()
  await expect(rows(page).first()).toHaveText('Bar TorreBar1,1 kmPendiente')
  // Only the text and an area of about 10 km leave the phone.
  expect(calls).toHaveLength(1)
  expect(Object.fromEntries(new URL(calls[0]).searchParams)).toMatchObject({ q: 'barrio inventado', lat: '40.4', lon: '-3.7' })

  await page.reload()
  await expect(rows(page)).toHaveText(HERE)
})

test('the map opens in the zone, and returns with the user', async ({ page }) => {
  await fakeMap(page)
  await openWith(page, [
    ...PLACES,
    ...[0, 1, 2, 3].map((i) => ({ name: `Vecino ${String(i)}`, location: { lat: 39.86 + i / 500, lng: -4.03 } })),
  ])
  await button(page, 'Elegir otra zona').tap()
  await chooseToledo(page)
  await button(page, 'Mapa').tap()

  const user = page.getByRole('img', { name: 'Tu ubicación' })
  await expect(page.getByText(/^Distancias desde Toledo/)).toBeVisible()
  await expect(user).toBeAttached()
  await expect(user).not.toBeInViewport()

  await button(page, 'Volver a mi ubicación').tap()
  await expect(user).toBeInViewport()
})

test('the page of a place shows where it is, and asks for the map only when it is opened', async ({ page }) => {
  const calls = await fakeMap(page)
  await openWith(page, [...PLACES, { name: 'Sin ubicación' }])
  await expect(rows(page).first()).toContainText('330 m')
  await button(page, /^Sin ubicación/).tap()
  await expect(button(page, 'Compartir')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Mapa de la ubicación' })).toHaveCount(0)
  await button(page, 'Sitios').tap()
  expect(calls).toEqual([])

  await button(page, /^Café Alfil/).tap()
  const map = page.getByRole('group', { name: 'Mapa de la ubicación' })
  await expect(map.locator('.pin')).toBeInViewport({ ratio: 1 })
  await expect.poll(() => calls.some((call) => call.includes('/invented/'))).toBe(true)
  // The service sees pieces of map, never the point nor the name.
  expect(calls.filter((call) => /40\.41|alfil/i.test(call))).toEqual([])
})

test('a place is shared from the menu of the phone, without what the user thinks of it', async ({ page }) => {
  // The browser of the tests has no share menu: this one takes note of what it receives, as the phone would.
  await page.addInitScript(() => {
    const shared: unknown[] = []
    Object.assign(window, { shared })
    Object.defineProperty(Navigator.prototype, 'share', {
      value: (data: ShareData) => {
        shared.push({ active: navigator.userActivation.isActive, ...data })
        return Promise.resolve()
      },
    })
  })
  await openWith(page, PLACES)
  await button(page, /^Café Alfil/).tap()
  await button(page, 'Compartir').tap()

  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: unknown[] }).shared)).toEqual([{
    active: true,
    text: 'Café Alfil\nCalle Inventada, 3\nhttps://www.google.com/maps/search/?api=1&query=40.41%2C+-3.7',
  }])
  await expect(button(page, 'Compartir')).toBeEnabled()
})
