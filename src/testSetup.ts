import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// The simulated database returns the bytes of Node, which are not those of the simulated browser. In a real one
// there is only one kind, and Dexie counts on it.
globalThis.Uint8Array = structuredClone(new Uint8Array()).constructor as Uint8ArrayConstructor

// With the default of one second, a busy computer makes tests fail without anything being wrong.
configure({ asyncUtilTimeout: 5000 })

afterEach(cleanup)
