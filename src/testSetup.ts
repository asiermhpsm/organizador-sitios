import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// The simulated database returns the bytes of Node, which are not those of the simulated browser. In a real one
// there is only one kind, and Dexie counts on it.
globalThis.Uint8Array = structuredClone(new Uint8Array()).constructor as Uint8ArrayConstructor

afterEach(cleanup)
