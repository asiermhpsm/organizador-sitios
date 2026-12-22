import { useRegisterSW } from 'virtual:pwa-register/react'

/** State of the installed version and how to replace it. */
export interface AppUpdate {
  /** Whether a newer version is downloaded and waiting. */
  available: boolean
  /** Activates the waiting version and reloads the page. */
  apply: () => void
}

/** Checks for a new version every time the user comes back to the app. */
function checkOnReturn(registration: ServiceWorkerRegistration): void {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    // Fails without connection; the next return tries again.
    registration.update().catch(() => undefined)
  })
}

/**
 * Registers the service worker, which makes the app work offline, and reports new versions.
 * The page never reloads until `apply` is called.
 */
export function useAppUpdate(): AppUpdate {
  const { needRefresh, updateServiceWorker } = useRegisterSW({
    onRegisteredSW: (_url, registration) => {
      if (registration) checkOnReturn(registration)
    },
    // The library skips the reload in the session that installed the app, so `apply` does it.
    onNeedReload: () => undefined,
  })

  return {
    available: needRefresh[0],
    apply: () => {
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        () => { window.location.reload() },
        { once: true },
      )
      void updateServiceWorker()
    },
  }
}
