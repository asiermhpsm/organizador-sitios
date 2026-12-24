import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { COUNTRIES } from '../domain/countries'
import { createTravelImage } from './travelImage'

const TEXTS = { title: '2 países', figures: ['1 continente', '3 ciudades'], aside: '1 % del mundo' }

/** What was drawn, in order. */
let filled: { color: string; path: string }[]
let written: unknown[][]
let actions: unknown[][]
/** Whether the browser is able to draw and to save. */
let able: { draw: boolean; save: boolean }

/** Shape of a canvas, which jsdom does not have. */
class FakePath {
  path: string
  constructor(path: string) { this.path = path }
}

beforeEach(() => {
  filled = []
  written = []
  actions = []
  able = { draw: true, save: true }
  vi.stubGlobal('Path2D', FakePath)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext(this: HTMLCanvasElement) {
    if (!able.draw) return null
    vi.spyOn(this, 'toBlob').mockImplementation((answer, type) => {
      actions.push(['toBlob', type, this.width, this.height])
      answer(able.save ? new Blob(['dibujo'], { type }) : null)
    })
    const note = (name: string) => (...values: unknown[]) => { actions.push([name, ...values]) }
    const context = {
      fillStyle: '',
      font: '',
      textAlign: '',
      save: note('save'),
      restore: note('restore'),
      translate: note('translate'),
      beginPath: note('beginPath'),
      rect: note('rect'),
      clip: note('clip'),
      fillRect: (...area: number[]) => { actions.push(['fillRect', context.fillStyle, ...area]) },
      fill: ({ path }: FakePath) => { filled.push({ color: context.fillStyle, path }) },
      stroke: () => undefined,
      fillText: (...text: unknown[]) => { written.push([...text, context.textAlign, context.fillStyle, context.font.split(' ').slice(0, 2).join(' ')]) },
    }
    return context as unknown as RenderingContext
  } as HTMLCanvasElement['getContext'])
})

afterEach(() => { vi.unstubAllGlobals() })

test('draws every country, with the visited ones in red, inside the space of the map', async () => {
  const file = await createTravelImage(new Set(['IT', 'JP']), TEXTS)

  expect([file.name, file.type, await file.text()]).toEqual(['mis-viajes.png', 'image/png', 'dibujo'])
  expect(filled).toHaveLength(COUNTRIES.length)
  expect(filled.filter(({ color }) => color === '#b3202c')).toHaveLength(2)
  expect(filled.filter(({ color }) => color === '#dcdce1')).toHaveLength(COUNTRIES.length - 2)
  expect(actions).toEqual([
    ['fillRect', '#ffffff', 0, 0, 1080, 1350], ['save'], ['translate', 0, 380], ['beginPath'], ['rect', 0, 0, 1080, 617], ['clip'], ['restore'],
    ['toBlob', 'image/png', 1080, 1350],
  ])
})

test('writes the figures around the map, without going out of the picture', async () => {
  await createTravelImage(new Set(), TEXTS)

  expect(written).toEqual([
    ['2 países', 80, 224, 920, 'left', '#111113', '700 160px'],
    ['1 continente', 80, 1177, 920, 'left', '#111113', '400 54px'],
    ['3 ciudades', 80, 1255, 920, 'left', '#111113', '400 54px'],
    ['1 % del mundo', 1000, 1255, 920, 'right', '#61616a', '400 54px'],
  ])
})

test.each([['draw', 'The browser cannot draw'], ['save', 'The browser cannot create the picture']] as const)(
  'fails if the browser is not able to %s', async (ability, message) => {
    able[ability] = false

    await expect(createTravelImage(new Set(), TEXTS)).rejects.toThrow(message)
  },
)
