import { afterEach, expect, test, vi } from 'vitest'
import { shareText } from './share'

const define = (name: 'share' | 'clipboard', value: unknown) => {
  Object.defineProperty(navigator, name, { configurable: true, value })
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'share')
  Reflect.deleteProperty(navigator, 'clipboard')
})

test('opens the share menu at once with the text', async () => {
  const share = vi.fn(() => Promise.resolve())
  define('share', share)

  const result = shareText('Café Alfil')

  // Safari only allows it while the press is being handled.
  expect(share.mock.calls).toEqual([[{ text: 'Café Alfil' }]])
  expect(await result).toBe('shared')
})

test('closing the menu is not an error, but anything else is', async () => {
  define('share', () => Promise.reject(new DOMException('Closed', 'AbortError')))
  expect(await shareText('Café Alfil')).toBe('cancelled')

  for (const error of [new DOMException('Not allowed', 'NotAllowedError'), new TypeError('Wrong')]) {
    define('share', () => Promise.reject(error))
    await expect(shareText('Café Alfil')).rejects.toBe(error)
  }
})

test('copies the text when there is no share menu', async () => {
  const writeText = vi.fn(() => Promise.resolve())
  define('clipboard', { writeText })

  expect(await shareText('Café Alfil')).toBe('copied')
  expect(writeText.mock.calls).toEqual([['Café Alfil']])

  define('clipboard', { writeText: () => Promise.reject(new DOMException('Not allowed', 'NotAllowedError')) })
  await expect(shareText('Café Alfil')).rejects.toThrow('Not allowed')
})
