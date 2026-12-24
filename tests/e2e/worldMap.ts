import type { Page } from '@playwright/test'

/** The drawing of the countries. It is there, empty, before they are painted. */
export const world = (page: Page) => page.locator('.world-map canvas')

/** Reads the picture of the map: the colour at this distance from its centre, and whether there is anything drawn. */
async function readWorld(page: Page, x: number, y: number): Promise<{ colour: number[]; drawn: boolean }> {
  const picture = (await world(page).screenshot({ scale: 'css' })).toString('base64')
  return page.evaluate(async ({ data, right, down }) => {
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
    return { colour: [...colour].slice(0, 3), drawn: pixels.some((pixel) => pixel !== pixels[0]) }
  }, { data: picture, right: x, down: y })
}

/** Red, green and blue of the map at this distance from its centre. */
export const colourAt = async (page: Page, x: number, y: number) => (await readWorld(page, x, y)).colour

/** Says whether there is some country painted. */
export const isWorldDrawn = async (page: Page) => (await readWorld(page, 0, 0)).drawn
