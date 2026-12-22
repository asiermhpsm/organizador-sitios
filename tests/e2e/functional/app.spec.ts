import { expect, test } from '@playwright/test'

test('opens on the places screen without errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('requestfailed', (request) => errors.push(request.url()))

  await page.goto('./')

  await expect(page).toHaveTitle('Rincones')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sitios')
  expect(errors).toEqual([])
})

test('moves between the three sections', async ({ page }) => {
  await page.goto('./')

  for (const name of ['Ideas', 'Ajustes', 'Sitios']) {
    await page.getByRole('button', { name }).tap()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
    await expect(page.locator('[aria-current="page"]')).toHaveText(name)
  }
})

test('fits the screen, with the bar at the bottom and nothing cut off', async ({ page }) => {
  await page.goto('./')

  const size = await page.evaluate(() => ({
    height: window.innerHeight,
    width: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
  }))
  const bar = await page.getByRole('navigation').boundingBox()

  expect(size.scrollWidth).toBe(size.width)
  expect(size.scrollHeight).toBe(size.height)
  expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeCloseTo(size.height, 0)
})

test('can be installed from the repository address', async ({ page, request, baseURL }) => {
  await page.goto('./')
  const manifestUrl = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifest = await (await request.get(manifestUrl ?? '')).json() as {
    name: string
    display: string
    start_url: string
    scope: string
    icons: { src: string }[]
  }

  expect(manifest).toMatchObject({
    name: 'Rincones',
    display: 'standalone',
    start_url: '/organizador-sitios/',
    scope: '/organizador-sitios/',
  })

  const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  for (const icon of [touchIcon ?? '', ...manifest.icons.map(({ src }) => src)]) {
    const response = await request.get(new URL(icon, baseURL).href)
    expect(response.headers()['content-type'], icon).toBe('image/png')
  }
})

test('only contacts its own server', async ({ page, baseURL }) => {
  const origins = new Set<string>()
  page.on('request', (request) => origins.add(new URL(request.url()).origin))

  await page.goto('./', { waitUntil: 'networkidle' })

  expect([...origins]).toEqual([new URL(baseURL ?? '').origin])
})
