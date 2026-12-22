import { afterEach, expect, test, vi } from 'vitest'
import { requestPersistentStorage } from './storage'

afterEach(() => { vi.unstubAllGlobals() })

test('asks to keep the data', async () => {
  const persist = vi.fn(() => Promise.resolve(true))
  vi.stubGlobal('navigator', { storage: { persist } })

  await requestPersistentStorage()

  expect(persist).toHaveBeenCalledOnce()
})

test.each([
  ['rejects the request', { storage: { persist: () => Promise.reject(new Error('denied')) } }],
  ['does not support it', {}],
])('does not fail when the browser %s', async (_case, navigator) => {
  vi.stubGlobal('navigator', navigator)

  await expect(requestPersistentStorage()).resolves.toBeUndefined()
})
