import type { Page, Route } from '@playwright/test'

/** Invented drawing with the same shape as the real one: pieces of map up to zoom 14. */
const style = (background: string) => ({
  version: 8,
  sources: {
    pieces: {
      type: 'raster', tiles: ['https://tiles.openfreemap.org/invented/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 14,
      attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': background } },
    { id: 'pieces', type: 'raster', source: 'pieces' },
  ],
})

/** Whether it is not the app. The photos have an address of their own, in the memory of the phone. */
export const isOutside = (url: URL) => url.hostname !== 'localhost' && url.protocol !== 'blob:'

/** Whether it belongs to the service of the maps. */
export const isOfMap = (url: URL) => url.hostname === 'tiles.openfreemap.org'

/** Answers a call to the service of the maps with the invented one. */
export async function answerWithMap(route: Route): Promise<void> {
  const url = route.request().url()
  if (url.endsWith('/styles/bright')) await route.fulfill({ json: style('#f2efe9') })
  else if (url.endsWith('/styles/dark')) await route.fulfill({ json: style('#0c0c0c') })
  else await route.fulfill({ path: 'tests/fixtures/map-piece.png' })
}

/** Answers with an invented map instead of the real service. Returns every address called outside the app. */
export async function fakeMap(page: Page): Promise<string[]> {
  const calls: string[] = []
  await page.route(isOutside, async (route) => {
    calls.push(route.request().url())
    await answerWithMap(route)
  })
  return calls
}
