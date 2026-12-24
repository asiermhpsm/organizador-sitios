import { afterEach, beforeEach, expect, test, vi, type Mock } from 'vitest'
import { sampleJpeg } from '../../tests/fixtures/photos'
import { photoUrl, reducePhoto } from './images'

/** What was done with each canvas, in the order in which they were created. */
let canvases: { size: [number, number]; quality: string; background: unknown[]; drawn: unknown[]; saved: unknown[] }[]
/** Size of the photo that the browser reads, or nothing if it is not an image. */
let decoded: { width: number; height: number } | undefined
/** Whether the browser is able to draw and to save. */
let able: { draw: boolean; save: boolean }

let createUrl: Mock<typeof URL.createObjectURL>
let releaseUrl: Mock<typeof URL.revokeObjectURL>

const FILE = new File(['contenido'], 'foto.png', { type: 'image/png' })

beforeEach(() => {
  canvases = []
  decoded = { width: 4000, height: 3000 }
  able = { draw: true, save: true }
  // What jsdom does not have.
  createUrl = vi.fn(() => 'blob:foto')
  URL.createObjectURL = createUrl
  releaseUrl = vi.fn()
  URL.revokeObjectURL = releaseUrl
  HTMLImageElement.prototype.decode = function decode(this: HTMLImageElement) {
    if (!decoded) return Promise.reject(new DOMException('Not an image', 'EncodingError'))
    Object.defineProperty(this, 'naturalWidth', { value: decoded.width })
    Object.defineProperty(this, 'naturalHeight', { value: decoded.height })
    return Promise.resolve()
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext(this: HTMLCanvasElement) {
    if (!able.draw) return null
    const canvas = { size: [this.width, this.height] as [number, number], quality: '', background: [] as unknown[], drawn: [] as unknown[], saved: [] as unknown[] }
    const number = canvases.push(canvas)
    const context = {
      fillStyle: '',
      set imageSmoothingQuality(quality: string) { canvas.quality = quality },
      fillRect(...area: number[]) { canvas.background = [context.fillStyle, ...area] },
      drawImage(source: Element, ...areas: number[]) { canvas.drawn = [source.tagName, ...areas] },
    }
    vi.spyOn(this, 'toBlob').mockImplementation((answer, type, quality) => {
      canvas.saved = [type, quality]
      answer(able.save ? new Blob([sampleJpeg(number)]) : null)
    })
    return context as unknown as RenderingContext
  } as HTMLCanvasElement['getContext'])
})

afterEach(() => {
  Reflect.deleteProperty(URL, 'createObjectURL')
  Reflect.deleteProperty(URL, 'revokeObjectURL')
  Reflect.deleteProperty(HTMLImageElement.prototype, 'decode')
})

test('reduces the photo and takes its thumbnail from the centre', async () => {
  const photo = await reducePhoto(FILE)

  expect(canvases).toEqual([
    {
      size: [1600, 1200], quality: 'high', background: ['#ffffff', 0, 0, 1600, 1200],
      drawn: ['IMG', 0, 0, 1600, 1200], saved: ['image/jpeg', 0.8],
    },
    {
      size: [168, 168], quality: 'high', background: ['#ffffff', 0, 0, 168, 168],
      drawn: ['CANVAS', 200, 0, 1200, 1200, 0, 0, 168, 168], saved: ['image/jpeg', 0.8],
    },
  ])
  expect([[...photo.image], [...photo.thumbnail]]).toEqual([[...sampleJpeg(1)], [...sampleJpeg(2)]])
  expect(createUrl.mock.calls).toEqual([[FILE]])
  expect(releaseUrl).toHaveBeenCalledExactlyOnceWith('blob:foto')
})

test('each photo has its own id, even with the same file', async () => {
  const [first, second] = [await reducePhoto(FILE), await reducePhoto(FILE)]

  expect(first.id).toBeTruthy()
  expect(second.id).not.toBe(first.id)
})

test.each([
  ['the file is not an image', () => { decoded = undefined }],
  ['it cannot draw', () => { able.draw = false }],
  ['it cannot save the drawing', () => { able.save = false }],
])('fails when %s, and forgets the file', async (_case, prepare) => {
  prepare()

  await expect(reducePhoto(FILE)).rejects.toThrow()
  expect(releaseUrl).toHaveBeenCalledExactlyOnceWith('blob:foto')
})

test('gives an address to a saved photo', async () => {
  expect(photoUrl(sampleJpeg(5))).toBe('blob:foto')

  const [file] = createUrl.mock.calls[0] as [Blob]
  expect(file.type).toBe('image/jpeg')
  expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([...sampleJpeg(5)])
})
