import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { useDarkMode } from './darkMode'

afterEach(() => { vi.unstubAllGlobals() })

test('says whether the phone is in dark mode and follows its changes until it is not needed', () => {
  const change = fakeDarkMode(true)
  const { result, unmount } = renderHook(() => useDarkMode())
  expect(result.current).toBe(true)

  act(() => { change(false) })
  expect(result.current).toBe(false)

  unmount()
  act(() => { change(true) })
  expect(result.current).toBe(false)
})
