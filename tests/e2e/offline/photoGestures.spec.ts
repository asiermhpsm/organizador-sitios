import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { openWith } from '../openWith'
import { MEADOW, savePhotosDirectly, SUNSET } from '../photos'

// Only Chrome lets the tests touch the screen with several fingers.
test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

type Finger = [x: number, y: number]

/** Moves the fingers from some positions to others, little by little, and raises them. */
async function drag(session: CDPSession, from: Finger[], to: Finger[]): Promise<void> {
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', fingers: Finger[]) => session.send(
    'Input.dispatchTouchEvent', { type, touchPoints: fingers.map(([x, y], id) => ({ x, y, id })) },
  )
  await send('touchStart', from)
  for (let step = 1; step <= 10; step += 1) {
    await send('touchMove', from.map(([x, y], i) => [x + ((to[i][0] - x) * step) / 10, y + ((to[i][1] - y) * step) / 10]))
  }
  await send('touchEnd', [])
}

/** Opens the first of two photos in full screen. */
async function openViewer(page: Page): Promise<CDPSession> {
  await openWith(page, [])
  await savePhotosDirectly(page, [SUNSET, MEADOW])
  await openWith(page, [{ name: 'Café Alfil', photos: [SUNSET.id, MEADOW.id] }])
  await page.getByRole('listitem').getByRole('button').click()
  await page.getByRole('button', { name: 'Ver foto 1 a pantalla completa' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('1 de 2')
  return page.context().newCDPSession(page)
}

const width = async (page: Page) => (await page.getByAltText('Foto 1 de Café Alfil').boundingBox())?.width ?? 0
const left = async (page: Page) => (await page.getByAltText('Foto 1 de Café Alfil').boundingBox())?.x ?? 0
const current = (page: Page) => page.getByRole('heading', { level: 1 })

test('one finger passes from one photo to the other', async ({ page }) => {
  const session = await openViewer(page)

  await drag(session, [[330, 450]], [[60, 450]])
  await expect(current(page)).toHaveText('2 de 2')
  await expect(page.getByAltText('Foto 2 de Café Alfil')).toBeInViewport({ ratio: 0.99 })

  await drag(session, [[60, 450]], [[330, 450]])
  await expect(current(page)).toHaveText('1 de 2')
})

test('two fingers enlarge the photo, one moves it without passing to the other, and two reduce it again', async ({ page }) => {
  const session = await openViewer(page)
  expect(await width(page)).toBe(390)

  await drag(session, [[145, 450], [245, 450]], [[95, 450], [295, 450]])
  await expect.poll(() => width(page)).toBeCloseTo(780, -1)
  // The page itself is not enlarged.
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1)

  const before = await left(page)
  await drag(session, [[300, 450]], [[200, 450]])
  await expect.poll(async () => await left(page) - before).toBeCloseTo(-100, -1)
  // It stops at the edge of the photo.
  await drag(session, [[380, 450]], [[10, 450]])
  await drag(session, [[380, 450]], [[10, 450]])
  await expect.poll(async () => await left(page) + await width(page)).toBeCloseTo(390, 0)
  await expect(current(page)).toHaveText('1 de 2')

  await drag(session, [[45, 450], [345, 450]], [[170, 450], [220, 450]])
  await expect.poll(() => width(page)).toBe(390)
  expect(await left(page)).toBe(0)
  await drag(session, [[330, 450]], [[60, 450]])
  await expect(current(page)).toHaveText('2 de 2')
})
