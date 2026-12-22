import { defineConfig } from 'vitest/config'

/** Only the domain tests, which need neither a browser nor a database. Used by Stryker. */
export default defineConfig({ test: { include: ['src/domain/**/*.test.ts'] } })
