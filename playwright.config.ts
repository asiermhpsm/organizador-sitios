import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4317/organizador-sitios/'

/** Runs against the production build: run `npm run build` first. */
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: 0,
  // The page of the run in GitHub shows which tests fail and why.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { baseURL: url, trace: 'retain-on-failure', serviceWorkers: 'block' },
  // More browsers at once saturate the computer and make the tests time out.
  workers: 4,
  projects: [
    { name: 'functional', testDir: 'tests/e2e/functional', grepInvert: /@speed/, use: { ...devices['iPhone 16e'] } },
    { name: 'accessibility', testDir: 'tests/e2e/accessibility', use: { ...devices['iPhone 16e'] } },
    {
      // Playwright only controls service workers in Chromium.
      name: 'offline',
      testDir: 'tests/e2e/offline',
      use: { ...devices['Desktop Chrome'], serviceWorkers: 'allow' },
    },
    // The letters change between systems, so the pictures are only compared in the image used by GitHub.
    ...(process.env.CI
      ? [{ name: 'visual', testDir: 'tests/e2e/visual', use: { ...devices['iPhone 16e'] } }]
      : []),
    {
      // One by one and after the others: with more work at the same time, they would measure the computer.
      name: 'speed',
      testDir: 'tests/e2e/functional',
      grep: /@speed/,
      workers: 1,
      dependencies: ['functional', 'accessibility', 'offline'],
      use: { ...devices['iPhone 16e'] },
    },
  ],
  snapshotPathTemplate: '{testDir}/screenshots/{arg}{ext}',
  webServer: { command: 'npm run preview -- --port 4317 --strictPort', url },
})
