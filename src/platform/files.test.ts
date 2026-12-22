import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { saveFile } from './files'

const FILE = new File(['contenido'], 'copia.json', { type: 'application/json' })
let downloads: { name: string; address: string }[]

/** Gives the browser a share menu, which jsdom does not have. */
function fakeShare(canShare: boolean, share = vi.fn<(data: ShareData) => Promise<void>>(() => Promise.resolve())) {
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => canShare })
  Object.defineProperty(navigator, 'share', { configurable: true, value: share })
  return share
}

beforeEach(() => {
  downloads = []
  URL.createObjectURL = (file) => `blob:${(file as File).name}`
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
    downloads.push({ name: this.download, address: this.href })
  })
})

afterEach(() => {
  Reflect.deleteProperty(navigator, 'canShare')
  Reflect.deleteProperty(navigator, 'share')
  Reflect.deleteProperty(URL, 'createObjectURL')
})

test('opens the share menu at once with only the file', async () => {
  const share = fakeShare(true)

  const result = saveFile(FILE)

  // Safari only allows it while the press is being handled.
  expect(share.mock.calls).toEqual([[{ files: [FILE] }]])
  expect(await result).toBe(true)
  expect(downloads).toEqual([])
})

test('closing the share menu is not an error', async () => {
  fakeShare(true, vi.fn(() => Promise.reject(new DOMException('Closed', 'AbortError'))))

  expect(await saveFile(FILE)).toBe(false)
  expect(downloads).toEqual([])
})

test.each([
  ['a refusal', new DOMException('Not allowed', 'NotAllowedError')],
  ['another error', new TypeError('Wrong')],
])('fails with %s', async (_case, error) => {
  fakeShare(true, vi.fn(() => Promise.reject(error)))

  await expect(saveFile(FILE)).rejects.toBe(error)
})

test.each([
  ['cannot share files', () => fakeShare(false)],
  ['has no share menu', () => undefined],
])('downloads the file when the browser %s', async (_case, prepare) => {
  const share = prepare()

  expect(await saveFile(FILE)).toBe(true)
  expect(downloads).toEqual([{ name: 'copia.json', address: 'blob:copia.json' }])
  if (share) expect(share).not.toHaveBeenCalled()
})
