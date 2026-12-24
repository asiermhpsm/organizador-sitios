import { expect, test, type Page } from '@playwright/test'
import { fakeMap } from '../fakeMap'
import { openWith } from '../openWith'

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')
const pin = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}, .*(pendiente|visitado)$`) })
const map = (page: Page) => page.getByRole('region', { name: 'Mapa' })

/** Where the centre of something is on the screen. */
async function centerOf(locator: ReturnType<typeof pin>): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox()
  if (!box) throw new Error('It is not on the screen')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Waits until the map stops, and returns where the place is. */
async function restingPlace(page: Page, name: string): Promise<{ x: number; y: number }> {
  let previous = { x: NaN, y: NaN }
  await expect.poll(async () => {
    const now = await centerOf(pin(page, name))
    const still = Math.hypot(now.x - previous.x, now.y - previous.y) < 0.5
    previous = now
    return still
  }, { intervals: [150] }).toBe(true)
  return previous
}

const PLACES = [
  { name: 'Café Alfil', categoryId: 'cafe', price: 1, rating: 4, location: { lat: 40.4123456, lng: -3.7012345 }, notes: 'Nota privada' },
  { name: 'Bar Torre', categoryId: 'bar', visited: true, location: { lat: 40.4187654, lng: -3.7056789 } },
  { name: 'Museo', categoryId: 'culture', location: { lat: 40.4201234, lng: -3.6954321 } },
  { name: 'Sin sitio' },
]

test.describe('with permission', () => {
  test.use({ permissions: ['geolocation'], geolocation: { latitude: 40.4156712, longitude: -3.7034589 } })

  test('shows the places, opens one and returns to the same map', async ({ page }) => {
    await fakeMap(page)
    await openWith(page, PLACES)
    await expect(title(page)).toHaveText('Cerca de ti')
    await button(page, 'Mapa').tap()

    for (const name of ['Café Alfil', 'Bar Torre', 'Museo']) await expect(pin(page, name)).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('img', { name: 'Tu ubicación' })).toBeInViewport({ ratio: 1 })
    await expect(page.getByText('Fuera del mapa: 1 sitio sin ubicación.')).toBeVisible()

    await pin(page, 'Bar Torre').tap()
    await expect(rows(page)).toHaveText(['Bar TorreBar390 mVisitado'])
    const before = await restingPlace(page, 'Bar Torre')
    await rows(page).getByRole('button').tap()
    await expect(title(page)).toHaveText('Bar Torre')
    await button(page, 'Mapa').tap()

    await expect(rows(page)).toHaveCount(1)
    const after = await restingPlace(page, 'Bar Torre')
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(2)

    await button(page, 'Lista').tap()
    await expect(rows(page)).toHaveCount(4)
  })

  test('sends nothing before opening the map, and never the places or the exact position', async ({ page }) => {
    const calls = await fakeMap(page)
    await openWith(page, PLACES)
    await expect(title(page)).toHaveText('Cerca de ti')
    expect(calls).toEqual([])

    await button(page, 'Mapa').tap()
    await pin(page, 'Bar Torre').tap()
    await button(page, 'Centrar en mi ubicación').tap()
    await restingPlace(page, 'Bar Torre')
    await expect.poll(() => calls.some((call) => call.includes('/invented/'))).toBe(true)

    // Only the drawing and its pieces, which are as large as a neighbourhood at the closest zoom.
    for (const call of calls) {
      expect(call).toMatch(/^https:\/\/tiles\.openfreemap\.org\/(styles\/bright|invented\/(\d|1[0-4])\/\d+\/\d+\.png)$/)
    }
  })

  test('the places stay in their point of the map when it moves, and the user can return', async ({ page }) => {
    await fakeMap(page)
    await openWith(page, PLACES)
    await expect(title(page)).toHaveText('Cerca de ti')
    await button(page, 'Mapa').tap()
    const cafe = await restingPlace(page, 'Café Alfil')
    const bar = await centerOf(pin(page, 'Bar Torre'))

    await map(page).focus()
    await page.keyboard.press('ArrowRight')
    const moved = await restingPlace(page, 'Café Alfil')
    const movedBar = await centerOf(pin(page, 'Bar Torre'))
    expect(moved.x).toBeLessThan(cafe.x - 50)
    expect(movedBar.x - moved.x).toBeCloseTo(bar.x - cafe.x, -0.5)
    expect(moved.y).toBeCloseTo(cafe.y, -0.5)

    await button(page, 'Centrar en mi ubicación').tap()
    await restingPlace(page, 'Café Alfil')
    const user = await centerOf(page.getByRole('img', { name: 'Tu ubicación' }))
    const area = await centerOf(map(page))
    expect(Math.hypot(user.x - area.x, user.y - area.y)).toBeLessThan(2)
  })

  test('a place where the user is can be seen and pressed', async ({ page }) => {
    await fakeMap(page)
    await openWith(page, [{ name: 'Aquí', location: { lat: 40.4156712, lng: -3.7034589 } }, PLACES[2]])
    await expect(title(page)).toHaveText('Cerca de ti')
    await button(page, 'Mapa').tap()
    await restingPlace(page, 'Aquí')

    await pin(page, 'Aquí').tap({ timeout: 5000 })

    await expect(rows(page)).toHaveText(['AquíOtros0 mPendiente'])
  })

  test('changes the drawing when the phone changes to dark mode', async ({ page }) => {
    const calls = await fakeMap(page)
    await openWith(page, PLACES)
    await button(page, 'Mapa').tap()
    await expect.poll(() => calls).toContain('https://tiles.openfreemap.org/styles/bright')

    await page.emulateMedia({ colorScheme: 'dark' })

    await expect.poll(() => calls).toContain('https://tiles.openfreemap.org/styles/dark')
    await expect(pin(page, 'Museo')).toBeVisible()
  })
})

test('joins the places that touch, separates them when pressed and lists the ones in the same point', async ({ page }) => {
  await fakeMap(page)
  const near = (name: string, lat: number) => ({ name, location: { lat, lng: -3.7 } })
  await openWith(page, [near('Uno', 40.41), near('Dos', 40.4102), near('Tres', 40.4102), near('Lejos', 41)])
  await button(page, 'Mapa').tap()

  await button(page, '3 sitios juntos').tap()
  await expect(pin(page, 'Uno')).toBeInViewport({ ratio: 1 })
  await expect(rows(page)).toHaveCount(0)
  await restingPlace(page, 'Uno')

  await button(page, '2 sitios juntos').tap()
  await expect(rows(page)).toHaveText(['DosOtrosPendiente', 'TresOtrosPendiente'])
  await rows(page).nth(1).getByRole('button').tap()
  await expect(title(page)).toHaveText('Tres')
})

test('uses the search and the filters of the list', async ({ page }) => {
  await fakeMap(page)
  await openWith(page, PLACES)
  await page.getByRole('searchbox').fill('a')
  await button(page, 'Mapa').tap()
  await expect(page.getByText('Búsqueda: a')).toBeVisible()

  await button(page, 'Filtros').tap()
  await button(page, 'Bar').tap()
  await button(page, 'Ver 1 sitio').tap()

  await expect(title(page)).toHaveText('Mapa')
  await expect(pin(page, 'Bar Torre')).toBeInViewport({ ratio: 1 })
  await expect(pin(page, 'Café Alfil')).toHaveCount(0)
  await expect(button(page, 'Filtros (1)')).toBeVisible()
})

test('a press outside closes the card, which never covers its place', async ({ page }) => {
  await fakeMap(page)
  // The second one opens near the bottom of the map.
  await openWith(page, [{ name: 'Norte', location: { lat: 40.5, lng: -3.7 } }, { name: 'Sur', location: { lat: 40.4, lng: -3.7 } }])
  await button(page, 'Mapa').tap()
  await restingPlace(page, 'Sur')

  await pin(page, 'Sur').tap()
  await expect(rows(page)).toHaveCount(1)
  const place = await restingPlace(page, 'Sur')
  const card = await rows(page).boundingBox()
  expect(place.y + 22).toBeLessThanOrEqual(card?.y ?? 0)

  await map(page).tap({ position: { x: 20, y: 200 } })
  await expect(rows(page)).toHaveCount(0)
})

test('says when the service does not answer, and the places are still there', async ({ page }) => {
  await page.route((url) => url.hostname !== 'localhost', (route) => route.fulfill({ status: 503 }))
  await openWith(page, PLACES)
  await button(page, 'Mapa').tap()

  await expect(page.getByText('El mapa no responde ahora, pero tus sitios sí salen.')).toBeVisible()
  await pin(page, 'Museo').tap()
  await expect(rows(page)).toHaveText(['MuseoCulturaPendiente'])
})

test('recovers when the phone discards the drawing', async ({ page }) => {
  const calls = await fakeMap(page)
  await openWith(page, PLACES)
  await button(page, 'Mapa').tap()
  await restingPlace(page, 'Museo')
  await expect.poll(() => calls.some((call) => call.includes('/invented/'))).toBe(true)
  const drawing = async () => (await map(page).screenshot()).toString('base64')
  let before = ''
  await expect.poll(async () => {
    const previous = before
    before = await drawing()
    return before === previous
  }).toBe(true)

  await map(page).evaluate(async (canvas: HTMLCanvasElement) => {
    const memory = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
    if (!memory) throw new Error('The drawing cannot be discarded')
    const lost = new Promise((resolve) => { canvas.addEventListener('webglcontextlost', resolve, { once: true }) })
    memory.loseContext()
    await lost
    // The browser needs a moment before returning it.
    await new Promise((resolve) => { setTimeout(resolve, 100) })
    memory.restoreContext()
  })

  await expect.poll(async () => await drawing() === before).toBe(true)
  await pin(page, 'Museo').tap()
  await expect(rows(page)).toHaveCount(1)
})

test('a long search and a long list of filters do not push the map out of the screen', async ({ page }) => {
  await fakeMap(page)
  await openWith(page, [{ ...PLACES[0], name: 'larguísimo'.repeat(12) }])
  await page.getByRole('searchbox').fill('larguísimo'.repeat(8))
  await button(page, 'Mapa').tap()
  await page.getByRole('button', { name: /pendiente$/ }).tap()

  await expect(rows(page)).toBeInViewport({ ratio: 0.99 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test.describe('with 1,000 places', () => {
  test.use({ permissions: ['geolocation'], geolocation: { latitude: 40.45, longitude: -3.7 } })

  test('opens and moves without delay', { tag: '@speed' }, async ({ page }) => {
    // Safari for Windows needs 15 seconds only to save the places.
    test.slow()
    await fakeMap(page)
    // A grid of about 90 x 130 kilometres.
    await openWith(page, Array.from({ length: 1000 }, (_, i) => ({
      name: `Sitio ${String(i)}`, location: { lat: 40 + (i % 40) / 50, lng: -4.4 + Math.floor(i / 40) / 16 },
    })))
    await expect(title(page)).toHaveText('Cerca de ti')
    const opening = await button(page, 'Mapa').evaluate((open: HTMLButtonElement) => new Promise<number>((resolve) => {
      const start = performance.now()
      open.click()
      const check = () => {
        if (document.querySelector('.user-dot')) resolve(performance.now() - start)
        else requestAnimationFrame(check)
      }
      check()
    }))
    await expect(page.getByRole('img', { name: 'Tu ubicación' })).toBeVisible()

    // The longest time that the screen stays frozen while the map comes closer and moves away.
    await map(page).focus()
    const stops: number[] = []
    for (let round = 0; round < 3; round++) {
      const measuring = page.evaluate(() => new Promise<number>((resolve) => {
        let longest = 0
        let previous = performance.now()
        const end = previous + 2500
        const measure = () => {
          const now = performance.now()
          longest = Math.max(longest, now - previous)
          previous = now
          if (now < end) requestAnimationFrame(measure)
          else resolve(longest)
        }
        requestAnimationFrame(measure)
      }))
      for (const key of ['-', '-', '-', '+', '+', '+']) {
        await page.keyboard.press(key)
        await page.waitForTimeout(400)
      }
      stops.push(await measuring)
    }
    // A stop caused by the places happens in every round. The computer can add others: the first map it draws, for example.
    const frozen = Math.min(...stops)
    test.info().annotations.push({ type: 'map time', description: `opens in ${String(Math.round(opening))} ms, longest stop in each round ${stops.map(Math.round).join(', ')} ms` })

    expect(opening).toBeLessThan(2000)
    expect(frozen).toBeLessThan(500)
  })
})
