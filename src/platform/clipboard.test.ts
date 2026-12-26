import { afterEach, expect, test, vi } from 'vitest'
import { readCopiedText } from './clipboard'

const setClipboard = (value: unknown) => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value }) }

afterEach(() => { setClipboard(undefined) })

test('reads what was copied, without the spaces around', async () => {
  setClipboard({ readText: () => Promise.resolve(' C875+G4 Madrid\n') })
  expect(await readCopiedText()).toBe('C875+G4 Madrid')
  setClipboard({ readText: () => Promise.resolve('') })
  expect(await readCopiedText()).toBe('')
})

test('tells that it cannot be read, if the user does not allow it or the phone has no way', async () => {
  setClipboard({ readText: vi.fn().mockRejectedValue(new DOMException('', 'NotAllowedError')) })
  expect(await readCopiedText()).toBeUndefined()
  setClipboard(undefined)
  expect(await readCopiedText()).toBeUndefined()
})
