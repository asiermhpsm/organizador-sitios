import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // GitHub Pages serves the app from the repository name.
  base: '/organizador-sitios/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'Rincones',
        short_name: 'Rincones',
        lang: 'es',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png}'],
        // Lets an update apply even in the session that installed the app.
        clientsClaim: true,
      },
    }),
  ],
  test: {
    restoreMocks: true,
    projects: [
      {
        test: {
          name: 'logic',
          include: ['src/{domain,data}/**/*.test.ts'],
          setupFiles: 'fake-indexeddb/auto',
        },
      },
      {
        test: {
          name: 'screens',
          environment: 'jsdom',
          // Finding elements by role is slow in jsdom, above all with several tests at once.
          testTimeout: 20_000,
          include: ['src/{ui,platform}/**/*.test.{ts,tsx}', 'src/*.test.tsx'],
          setupFiles: ['fake-indexeddb/auto', 'src/testSetup.ts'],
        },
      },
    ],
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/testSetup.ts'],
      thresholds: {
        lines: 90,
        branches: 85,
        'src/domain/**': { lines: 100, branches: 95 },
        'src/data/**': { lines: 100, branches: 95 },
      },
    },
  },
})
