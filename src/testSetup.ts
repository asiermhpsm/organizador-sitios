import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// The simulated database returns the bytes of Node, which are not those of the simulated browser. In a real one
// there is only one kind, and Dexie counts on it.
globalThis.Uint8Array = structuredClone(new Uint8Array()).constructor as Uint8ArrayConstructor

// Dexie looks at the kind of bytes when it loads, so it goes after the change.
const { draftsDb } = await import('./data/drafts')

// With the default of one second, a busy computer makes tests fail without anything being wrong.
configure({ asyncUtilTimeout: 5000 })

afterEach(async () => {
  cleanup()
  // What a test leaves written in a form does not appear in the next one.
  await draftsDb.delete()
  await draftsDb.open()
})

// jsdom does not draw, so it cannot scroll.
Element.prototype.scrollIntoView = () => undefined
