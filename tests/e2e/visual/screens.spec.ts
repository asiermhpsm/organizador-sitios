import { expect, test, type Page } from '@playwright/test'
import { ALFIL, ALFIL_FAR, photonAnswer } from '../../fixtures/photon'
import { fakeMap } from '../fakeMap'
import { fakeSearch } from '../fakeSearch'
import { openWith, saveDirectly } from '../openWith'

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

const IDEAS = [
  {
    name: 'Libro de aperturas de ajedrez', recipients: ['Marta'], occasions: ['Cumpleaños'], price: 25,
    shop: 'Librería El Peón', website: 'https://libreria.example/', location: { lat: 40.409, lng: -3.7 },
    notes: 'Mejor la edición de tapa dura.',
  },
  { name: 'Dado personalizado', recipients: ['Luis', 'Marta'], occasions: ['Navidad'], price: 12.5 },
  { name: 'Tienda de espadas', location: { lat: 40.42, lng: -3.72 } },
  { name: 'Taza de cerámica', recipients: ['Elena'], price: 15, bought: true, location: { lat: 40.45, lng: -3.7 } },
]

/** Saves the ideas as well and opens their tab. */
async function openIdeas(page: Page): Promise<void> {
  await saveDirectly(page, [], IDEAS)
  await expect(page.getByText('330 m')).toBeVisible()
  await button(page, 'Ideas').tap()
}

/** Searches the location of a new place, with this answer. */
async function searchLocation(page: Page, answer: object): Promise<void> {
  await fakeSearch(page, answer)
  await button(page, 'Añadir sitio').tap()
  await page.getByLabel('Nombre').fill('Café Alfil')
  await button(page, 'Buscar por nombre').tap()
  await button(page, 'Buscar').tap()
}

/** Opens the map and waits until all its pieces are drawn. */
async function openMap(page: Page): Promise<void> {
  const calls = await fakeMap(page)
  await button(page, 'Mapa').tap()
  await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
  await expect.poll(() => calls.some((call) => call.includes('/invented/'))).toBe(true)
  await page.waitForLoadState('networkidle')
}

/** Leaves each screen ready for its picture. All of them start in the list, with the places above. */
const SCREENS: Record<string, (page: Page) => Promise<void>> = {
  list: async () => { /* It is the first screen. */ },
  place: async (page) => { await page.getByText('Café Alfil').tap() },
  form: async (page) => {
    await page.getByText('Café Alfil').tap()
    await button(page, 'Editar').tap()
  },
  'found-locations': async (page) => {
    await searchLocation(page, photonAnswer(
      ALFIL,
      { street: 'Calle Inventada', housenumber: '3', city: 'Madrid', country: 'España', lat: 40.411, lng: -3.7 },
      { ...ALFIL, name: 'Asociación Cultural Amigos del Café Alfil y de los Juegos de Mesa', lat: 40.43 },
      ALFIL_FAR,
    ))
    await expect(page.getByRole('listitem')).toHaveCount(4)
  },
  'location-not-found': async (page) => {
    await searchLocation(page, photonAnswer())
    await expect(page.getByText('No hay resultados.')).toBeVisible()
  },
  'chosen-location': async (page) => {
    await searchLocation(page, photonAnswer(ALFIL))
    await page.getByRole('listitem').getByRole('button').tap()
    await expect(page.getByText(/^Elegido/)).toBeVisible()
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
  map: openMap,
  'map-card': async (page) => {
    await openMap(page)
    await button(page, '2 sitios juntos').tap()
    await page.getByRole('button', { name: 'Café Alfil, Café, visitado' }).tap()
    await expect(page.getByRole('listitem')).toHaveCount(1)
  },
  'map-without-service': async (page) => {
    await page.route((url) => url.hostname !== 'localhost', (route) => route.abort())
    await page.getByRole('searchbox').fill('nada')
    await button(page, 'Mapa').tap()
    await expect(page.getByText('El mapa no responde ahora')).toBeVisible()
  },
  'no-ideas': async (page) => { await button(page, 'Ideas').tap() },
  ideas: openIdeas,
  idea: async (page) => {
    await openIdeas(page)
    await page.getByText('Libro de aperturas').tap()
  },
  'idea-form': async (page) => {
    await openIdeas(page)
    await page.getByText('Libro de aperturas').tap()
    await button(page, 'Editar').tap()
  },
  'idea-filters': async (page) => {
    await openIdeas(page)
    await button(page, 'Filtros').tap()
    await button(page, 'Marta').tap()
    await expect(button(page, 'Ver 2 ideas y 1 sin dato')).toBeVisible()
  },
  'filtered-ideas': async (page) => {
    await openIdeas(page)
    await button(page, 'Filtros').tap()
    await button(page, 'Marta').tap()
    await button(page, 'Cerrar').tap()
  },
  'list-with-ideas': async (page) => {
    await openIdeas(page)
    await button(page, 'Sitios').tap()
  },
  'map-with-ideas': async (page) => {
    await openIdeas(page)
    await button(page, 'Sitios').tap()
    await openMap(page)
    await page.getByRole('button', { name: 'Tienda de espadas, Idea, por comprar' }).tap()
    await expect(page.getByRole('listitem')).toHaveCount(1)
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
      // Without animations, a picture is never taken while the map still moves.
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await openWith(page, PLACES)
      await expect(page.getByText('330 m')).toBeVisible()

      await open(page)

      await expect(page).toHaveScreenshot(`${name}-${colorScheme}.png`)
    })
  }
}
