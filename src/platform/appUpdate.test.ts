import { act, renderHook } from '@testing-library/react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { useAppUpdate } from './appUpdate'

vi.mock('virtual:pwa-register/react', () => ({ useRegisterSW: vi.fn() }))

const updateServiceWorker = vi.fn(() => Promise.resolve())

/** Renders the hook and returns it with the options it gave to the library. */
function setUp(needRefresh = false) {
  vi.mocked(useRegisterSW).mockReturnValue({
    needRefresh: [needRefresh, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker,
  })
  const { result } = renderHook(() => useAppUpdate())
  const options = vi.mocked(useRegisterSW).mock.lastCall?.[0]
  if (!options) throw new Error('The service worker was not registered')
  return { result, options }
}

function changeVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  updateServiceWorker.mockClear()
})

test.each([true, false])('reports whether a new version is waiting: %s', (waiting) => {
  expect(setUp(waiting).result.current.available).toBe(waiting)
})

test('looks for a new version when the user returns, not when leaving', () => {
  const update = vi.fn(() => Promise.resolve())
  setUp().options.onRegisteredSW?.('sw.js', { update } as unknown as ServiceWorkerRegistration)

  changeVisibility('hidden')
  expect(update).not.toHaveBeenCalled()

  changeVisibility('visible')
  expect(update).toHaveBeenCalledOnce()
})

test('ignores a failed check and tries again on the next return', async () => {
  const update = vi.fn(() => Promise.reject(new Error('offline')))
  setUp().options.onRegisteredSW?.('sw.js', { update } as unknown as ServiceWorkerRegistration)

  // An unhandled rejection would make the run fail.
  changeVisibility('visible')
  await Promise.resolve()
  changeVisibility('visible')

  expect(update).toHaveBeenCalledTimes(2)
})

test('accepts a browser that returns no registration', () => {
  const { options } = setUp()

  expect(() => options.onRegisteredSW?.('sw.js', undefined)).not.toThrow()
})

test('reloads once, and only after the new version takes control', () => {
  const serviceWorker = new EventTarget()
  const reload = vi.fn()
  vi.stubGlobal('navigator', { serviceWorker })
  vi.stubGlobal('location', { reload })
  const { result, options } = setUp(true)

  act(() => { result.current.apply() })
  options.onNeedReload?.()

  expect(updateServiceWorker).toHaveBeenCalledOnce()
  expect(reload).not.toHaveBeenCalled()

  serviceWorker.dispatchEvent(new Event('controllerchange'))
  serviceWorker.dispatchEvent(new Event('controllerchange'))

  expect(reload).toHaveBeenCalledOnce()
  vi.unstubAllGlobals()
})
