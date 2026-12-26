import type { Page } from '@playwright/test'

/** The drawing of the countries. It is there, empty, before they are painted. */
export const world = (page: Page) => page.locator('.world-map canvas')

/**
 * How long a map can take to be painted. The browsers of the tests do it without a graphics card: the first picture of
 * the globe is a single step of about 2 seconds, and of more than 4 with several browsers at once.
 */
export const DRAWING = { timeout: 15_000 }

/** Part of the map that the countries take, at least. The points of the cities, which can be painted before them, take less. */
const COUNTRIES_PART = 0.05

/** The sea of the ball, light and dark. It is there before the countries. */
const BALL_SEAS = [[0xec, 0xee, 0xf2], [0x17, 0x18, 0x1b]]

/** Reads the picture of the map: the colour at this distance from its centre, and whether the ball and the countries are drawn. */
async function readWorld(page: Page, x: number, y: number): Promise<{ colour: number[]; drawn: boolean; ball: boolean }> {
  const picture = (await world(page).screenshot({ scale: 'css' })).toString('base64')
  return page.evaluate(async ({ data, right, down, part, seas }) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('The picture cannot be read')
    context.drawImage(image, 0, 0)
    const pixels = new Uint32Array(context.getImageData(0, 0, image.width, image.height).data.buffer)
    const colour = context.getImageData(image.width / 2 + right, image.height / 2 + down, 1, 1).data
    const ballSeas = seas.map(([red, green, blue]) => new Uint32Array(new Uint8Array([red, green, blue, 255]).buffer)[0])
    const inside = pixels.filter((pixel) => pixel !== pixels[0])
    const countries = inside.filter((pixel) => !ballSeas.includes(pixel))
    return {
      colour: [...colour].slice(0, 3),
      drawn: countries.length > pixels.length * part,
      ball: inside.length - countries.length > pixels.length * part,
    }
  }, { data: picture, right: x, down: y, part: COUNTRIES_PART, seas: BALL_SEAS })
}

/** Red, green and blue of the map at this distance from its centre. */
export const colourAt = async (page: Page, x: number, y: number) => (await readWorld(page, x, y)).colour

/** Says whether the countries are painted. */
export const isWorldDrawn = async (page: Page) => (await readWorld(page, 0, 0)).drawn

/** Says whether the ball is painted with its countries. A moment before, the flat map is still there, or the ball is empty. */
export async function isGlobeDrawn(page: Page): Promise<boolean> {
  const { drawn, ball } = await readWorld(page, 0, 0)
  return drawn && ball
}
