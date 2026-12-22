import { expect, test, type Page } from '@playwright/test'
import { openWith } from '../openWith'

test.describe.configure({ mode: 'parallel' })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

const PLACES = [
  {
    name: 'Café Alfil', categoryId: 'cafe', price: 1, rating: 4, visited: true, tags: ['ajedrez', 'tranquilo'],
    setting: 'indoor', needsBooking: false, website: 'https://cafealfil.example/',
    location: { lat: 40.41, lng: -3.7 }, notes: 'Prestan los tableros en la barra.',
  },
  { name: 'Taberna La Encina', categoryId: 'restaurant', price: 2, cuisine: 'Griega', location: { lat: 40.43, lng: -3.69 } },
  { name: 'Mercadillo del Río', categoryId: 'market', dates: { start: '2026-12-01', end: '2027-01-06', yearly: true } },
  { name: 'Senda del Hayedo', categoryId: 'route', rating: 5, routeKm: 9, location: { lat: 40.9, lng: -3.9 } },
]

/** Leaves each screen ready for its picture. All of them start in the list, with the places above. */
const SCREENS: Record<string, (page: Page) => Promise<void>> = {
  list: async () => { /* It is the first screen. */ },
  place: async (page) => { await page.getByText('Café Alfil').tap() },
  form: async (page) => {
    await page.getByText('Café Alfil').tap()
    await button(page, 'Editar').tap()
  },
  filters: async (page) => {
    await button(page, 'Precio').tap()
    await button(page, '€').tap()
    await expect(button(page, 'Ver 1 sitio y 2 sin dato')).toBeVisible()
  },
  'filtered-list': async (page) => {
    await button(page, 'Precio').tap()
    await button(page, '€').tap()
    await button(page, 'Cerrar').tap()
  },
  settings: async (page) => { await button(page, 'Ajustes').tap() },
  categories: async (page) => {
    await button(page, 'Ajustes').tap()
    await button(page, 'Categorías').tap()
  },
  category: async (page) => {
    await button(page, 'Ajustes').tap()
    await button(page, 'Categorías').tap()
    await button(page, 'Café').tap()
  },
  restore: async (page) => {
    await button(page, 'Ajustes').tap()
    await page.getByLabel('Archivo de la copia').setInputFiles('tests/fixtures/backup-v1.json')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Restaurar una copia')
  },
}

test.use({ permissions: ['geolocation'], geolocation: { latitude: 40.413, longitude: -3.7 }, timezoneId: 'Europe/Madrid' })

for (const colorScheme of ['light', 'dark'] as const) {
  for (const [name, open] of Object.entries(SCREENS)) {
    test(`${name} looks as approved in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await openWith(page, PLACES)
      await expect(page.getByText('330 m')).toBeVisible()

      await open(page)

      await expect(page).toHaveScreenshot(`${name}-${colorScheme}.png`)
    })
  }
}
