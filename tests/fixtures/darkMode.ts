import { vi } from 'vitest'

/** Replaces the light or dark mode of the device. Returns how to change it. */
export function fakeDarkMode(dark = false): (dark: boolean) => void {
  const listeners = new Set<() => void>()
  let matches = dark
  vi.stubGlobal('matchMedia', () => ({
    get matches() { return matches },
    addEventListener: (_: string, listener: () => void) => { listeners.add(listener) },
    removeEventListener: (_: string, listener: () => void) => { listeners.delete(listener) },
  }))
  return (next) => {
    matches = next
    for (const listener of listeners) listener()
  }
}
