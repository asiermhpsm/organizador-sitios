import { useSyncExternalStore } from 'react'

const query = () => matchMedia('(prefers-color-scheme: dark)')

function subscribe(onChange: () => void) {
  const dark = query()
  dark.addEventListener('change', onChange)
  return () => { dark.removeEventListener('change', onChange) }
}

/** Says whether the phone is in dark mode, and follows its changes. */
export function useDarkMode(): boolean {
  return useSyncExternalStore(subscribe, () => query().matches)
}
