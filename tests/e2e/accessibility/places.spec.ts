import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '../test'
import { ALFIL, photonAnswer } from '../../fixtures/photon'
import { fakeMap } from '../fakeMap'
import { fakeSearch } from '../fakeSearch'
import { leaveNewPlace, locationOf, searchLocation, writeByHand, writeWithLocation } from '../newPlace'
import { openWith, saveDirectly } from '../openWith'
import { MEADOW, savePhotosDirectly, SUNSET } from '../photos'

test.describe.configure({ mode: 'parallel' })

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })

/** Opens the form with every kind of field filled. */
async function fillForm(page: Page): Promise<void> {
  await page.goto('./')
  await writeWithLocation(page, '40.41, -3.70', 'Café Alfil')
  await button(page, 'Café').tap()
  await button(page, 'Más detalles').tap()
  await button(page, 'Interior').tap()
  await button(page, '€€').tap()
  await button(page, '4 de 5').tap()
  await page.getByLabel('Etiquetas').fill('ajedrez')
  await button(page, 'Añadir').tap()
  await page.getByLabel('Web').fill('cafealfil.example')
  await page.getByLabel('Hasta').fill('2026-12-31')
  await page.getByLabel('Notas').fill('Prestan los tableros')
  await button(page, 'Guardar').tap()
}

/** Starts a new place by searching its name, with this answer. There is another one with that name. */
async function searchName(page: Page, answer: object): Promise<void> {
  await fakeSearch(page, answer)
  await openWith(page, [{ name: 'Club Alfil' }])
  await button(page, 'Añadir sitio').tap()
  await searchLocation(page, 'alfil')
}

/** Opens the map with a place alone, two in the same point and one without a location. */
async function openMap(page: Page): Promise<void> {
  await fakeMap(page)
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: 40.413, longitude: -3.7 })
  await openWith(page, [
    { name: 'Café Alfil', categoryId: 'cafe', location: { lat: 40.41, lng: -3.7 } },
    { name: 'Bar', visited: true, location: { lat: 40.42, lng: -3.7 } },
    { name: 'Museo', visited: true, location: { lat: 40.42, lng: -3.7 } },
    { name: 'Sin sitio' },
  ])
  await button(page, 'Mapa').tap()
  await expect(page.getByRole('img', { name: 'Tu ubicación' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
}

async function openCategories(page: Page): Promise<void> {
  await page.goto('./')
  await button(page, 'Ajustes').tap()
  await button(page, 'Categorías').tap()
}

const IDEAS = [
  {
    name: 'Libro', recipients: ['Marta'], occasions: ['Navidad'], price: 25, shop: 'El Peón',
    website: 'https://libreria.example/', location: { lat: 40.41, lng: -3.7 }, notes: 'Tapa dura',
  },
  { name: 'Dado', recipients: ['Luis'] },
  { name: 'Taza', bought: true, price: 10, location: { lat: 40.42, lng: -3.7 } },
]

/** Opens the tab of the ideas with some of them saved. */
async function openIdeas(page: Page): Promise<void> {
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: 40.413, longitude: -3.7 })
  await openWith(page, [], IDEAS)
  await expect(page.getByText('330 m')).toBeVisible()
  await button(page, 'Ideas').tap()
}

/** Opens the list with a place with two photos and an idea with another one. */
async function openWithPhotos(page: Page): Promise<void> {
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: 40.413, longitude: -3.7 })
  await openWith(page, [])
  await savePhotosDirectly(page, [SUNSET, MEADOW, { ...MEADOW, id: 'idea' }])
  await saveDirectly(
    page,
    [{ name: 'Café Alfil', location: { lat: 40.41, lng: -3.7 }, photos: [SUNSET.id, MEADOW.id] }],
    [{ name: 'Libro', location: { lat: 40.42, lng: -3.7 }, photos: ['idea'] }],
  )
  await expect(page.locator('.thumbnail img')).toHaveCount(2)
  await expect(page.getByText('330 m')).toBeVisible()
}

const TRIPS = [
  {
    countries: ['IT'], dates: { start: '2025-10-05', end: '2025-10-10' },
    cities: [{ name: 'Roma', country: 'IT', location: { lat: 41.89, lng: 12.48 } }],
  },
  { countries: ['FR', 'GL'], name: 'Viaje inventado' },
]

/** Opens a part of the tab of the trips, with some of them saved. */
async function openTrips(page: Page, part: string, trips: object[] = TRIPS, marks: object[] = []): Promise<void> {
  await openWith(page, [{ name: 'Trattoria', location: { lat: 41.9, lng: 12.5 } }, { name: 'Bar' }], [], trips, marks)
  await button(page, 'Viajes').tap()
  await page.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name: part }).tap()
}

const GRANADA = { name: 'Granada', country: 'ES', location: { lat: 37.18, lng: -3.6 } }

/** Opens a trip that has all that a trip can have. */
async function openTripWithExtras(page: Page): Promise<void> {
  await page.goto('./')
  await expect(page.getByText('Todavía no hay sitios.')).toBeVisible()
  await savePhotosDirectly(page, [SUNSET])
  await openTrips(page, 'Viajes', [{ ...TRIPS[0], photos: [SUNSET.id], rating: 4, notes: 'Volver en primavera.' }])
  await expect(page.locator('.thumbnail img')).toBeVisible()
  await page.getByRole('listitem').getByRole('button').tap()
}

/** Opens the search of cities and countries of a new trip, and writes this. */
async function searchDestination(page: Page, text: string): Promise<void> {
  await page.goto('./')
  await button(page, 'Viajes').tap()
  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad, país o lugar').tap()
  await expect(page.getByText('Abriendo la lista de ciudades...')).toBeHidden()
  await page.getByLabel('Lugar o Plus Code').fill(text)
}

/** A place with three locations, two of them with a zone. */
const LUNA = {
  id: 'luna', name: 'Café Luna', categoryId: 'cafe', price: 1, rating: 4,
  location: { lat: 40.417, lng: -3.703, label: 'Calle Inventada 3, Madrid' },
  moreLocations: [{ lat: 40.455, lng: -3.69, label: 'Norte' }, { lat: 40.405, lng: -3.695 }],
}

/** Opens the app with that place, knowing where the user is. */
async function openLuna(page: Page): Promise<void> {
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: 40.413, longitude: -3.7 })
  await openWith(page, [LUNA])
  await expect(page.getByText('3 ubicaciones')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cerca de ti')
}

/** Opens each screen as the user would. */
const SCREENS: Record<string, (page: Page) => Promise<void>> = {
  'no trips': async (page) => {
    await openTrips(page, 'Resumen', [])
    await expect(page.getByText('Todavía no hay viajes.')).toBeVisible()
  },
  'travel summary': async (page) => {
    await openTrips(page, 'Resumen')
    await expect(page.getByText('2 países')).toBeVisible()
    await expect(page.locator('.world-map canvas')).toBeVisible()
  },
  trips: async (page) => {
    await openTrips(page, 'Viajes')
    await expect(page.getByRole('listitem')).toHaveCount(2)
  },
  countries: async (page) => {
    await openTrips(page, 'Países')
    await expect(page.getByText('2 de 45')).toBeVisible()
  },
  country: async (page) => {
    await openTrips(page, 'Países')
    await page.getByRole('button', { name: /^Italia1 viaje/ }).or(page.getByRole('button', { name: /^Italia 1 viaje/ })).tap()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Italia')
    await expect(page.locator('.world-map canvas')).toBeVisible()
  },
  'territory without visits': async (page) => {
    await openTrips(page, 'Países')
    await button(page, 'Taiwán').tap()
    await expect(page.getByText('Es un territorio')).toBeVisible()
    await expect(page.locator('.world-map canvas')).toBeVisible()
  },
  'map of the trips': async (page) => {
    await openTrips(page, 'Resumen')
    await button(page, 'Ampliar').tap()
    await expect(page.getByText('Toca un país')).toBeVisible()
    await expect(page.locator('.world-map canvas')).toBeVisible()
  },
  'map of the trips by years': async (page) => {
    await openTrips(page, 'Resumen', [...TRIPS, { countries: ['PT'], dates: { start: '2018', end: '2018' } }])
    await button(page, 'Ampliar').tap()
    await button(page, 'Por años').tap()
    await expect(page.getByText('Visitados antes: 1')).toBeVisible()
    await expect(page.locator('.world-map canvas')).toBeVisible()
  },
  trip: async (page) => {
    await openTrips(page, 'Viajes', [{ ...TRIPS[0], name: 'Puente', placeIds: ['0'] }])
    await page.getByRole('listitem').getByRole('button').tap()
    await expect(page.getByText('Trattoria')).toBeVisible()
  },
  'places of a trip': async (page) => {
    await openTrips(page, 'Viajes', [{ ...TRIPS[0], placeIds: ['0'] }])
    await page.getByRole('listitem').getByRole('button').tap()
    await button(page, 'Añadir o quitar sitios').tap()
    await expect(page.getByRole('listitem')).toHaveCount(2)
  },
  'globe of the trips': async (page) => {
    await openTrips(page, 'Resumen', TRIPS, [{ id: 'PE', state: 'wanted' }])
    await expect(page.getByText('Quiero ir', { exact: true })).toBeVisible()
    await button(page, 'Ampliar').tap()
    await button(page, 'Globo').tap()
    await expect(page.locator('.world-map canvas')).toBeVisible()
  },
  'countries to visit': async (page) => {
    await openTrips(page, 'Países', TRIPS, [{ id: 'PE', state: 'wanted' }])
    await button(page, 'Quiero ir').tap()
    await expect(page.getByRole('listitem')).toHaveCount(1)
  },
  'country to visit': async (page) => {
    await openTrips(page, 'Países', TRIPS, [{ id: 'PE', state: 'wanted' }])
    await button(page, 'Quiero ir').tap()
    await page.getByRole('listitem').getByRole('button').last().tap()
    await expect(button(page, 'Ya no quiero ir')).toBeVisible()
  },
  'provinces of Spain': async (page) => {
    await openTrips(page, 'Resumen', [{ ...TRIPS[0], countries: ['ES'], cities: [GRANADA] }], [{ id: 'ES-TE', state: 'visited' }])
    await page.getByRole('button', { name: /^España por provincias/ }).tap()
    await expect(page.getByText('2 de 50 provincias')).toBeVisible()
  },
  'picture to share': async (page) => {
    await openTrips(page, 'Resumen')
    await button(page, 'Imagen para compartir').tap()
    await expect(page.getByRole('img', { name: /^Mapa del mundo con/ })).toBeVisible()
  },
  'trip with a photo, stars and notes': async (page) => {
    await openTripWithExtras(page)
    await expect(page.locator('.photos img')).toBeVisible()
    await expect(page.getByText('Volver en primavera.')).toBeVisible()
  },
  'form of a trip with a photo, stars and notes': async (page) => {
    await openTripWithExtras(page)
    await button(page, 'Editar').tap()
    await expect(page.getByAltText('Foto', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Notas')).toHaveValue('Volver en primavera.')
  },
  'place with trips': async (page) => {
    await openTrips(page, 'Viajes', [{ ...TRIPS[0], placeIds: ['0'] }])
    await button(page, 'Sitios').tap()
    await page.getByText('Trattoria').tap()
    await expect(page.getByText('Viajes en los que lo visitaste')).toBeVisible()
  },
  'city of the user': async (page) => {
    await openTrips(page, 'Resumen')
    await button(page, 'Elegir mi ciudad para saber lo más lejos de casa').tap()
    await page.getByLabel('Ciudad').fill('gran')
    await expect(page.getByRole('listitem').first()).toBeVisible()
  },
  'empty trip form': async (page) => {
    await page.goto('./')
    await button(page, 'Viajes').tap()
    await button(page, 'Añadir viaje').tap()
    await expect(button(page, 'Guardar')).toBeDisabled()
  },
  'trip form with errors': async (page) => {
    await searchDestination(page, 'roma')
    await page.getByRole('listitem').first().getByRole('button').tap()
    await button(page, 'Hecho').tap()
    await button(page, 'Guardar').tap()
    await expect(page.getByText('Elige el día de ida.')).toBeVisible()
  },
  'cities found': async (page) => {
    await searchDestination(page, 'gran')
    await expect(page.getByRole('listitem').first()).toBeVisible()
  },
  'search of a town': async (page) => {
    await fakeSearch(page, photonAnswer({ name: 'Aldea Inventada', country: 'España', lat: 40, lng: -3 }))
    await searchDestination(page, 'aldea inventada')
    await button(page, 'Buscar').tap()
    await expect(page.getByRole('listitem')).toHaveCount(1)
  },
  'place of a trip with a code': async (page) => {
    await searchDestination(page, 'C875+G4 Madrid')
    await button(page, 'Buscar').tap()
    await button(page, 'Cambiar de ciudad').tap()
    await expect(page.getByLabel('Nombre del lugar')).toBeVisible()
  },
  'form with a code and its cities': async (page) => {
    await page.goto('./')
    await writeWithLocation(page, 'C875+G4 Madrid', 'Bar Inventado')
    await button(page, 'Cambiar de ciudad').tap()
    await expect(button(page, 'Madrid, Colombia')).toBeVisible()
  },
  'code without its city': async (page) => {
    await page.goto('./')
    await button(page, 'Añadir sitio').tap()
    await searchLocation(page, 'C875+G4')
    await expect(page.getByText(/^Falta la ciudad/)).toBeVisible()
  },
  'start of a new place': async (page) => {
    await page.goto('./')
    await button(page, 'Añadir sitio').tap()
    await expect(button(page, 'Pegar')).toBeVisible()
  },
  'empty form': async (page) => {
    await page.goto('./')
    await writeByHand(page, '')
    await expect(button(page, 'Guardar')).toBeDisabled()
  },
  'list with a place with several locations': openLuna,
  'place with several locations': async (page) => {
    await openLuna(page)
    await page.getByText('Café Luna').tap()
    await expect(page.getByRole('link', { name: /^Cómo llegar a / })).toHaveCount(3)
    await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
  },
  'search of another zone': async (page) => {
    await fakeSearch(page, photonAnswer({ name: 'Granada Vieja', city: 'Madrid', country: 'España', lat: 40.42, lng: -3.7 }))
    await openLuna(page)
    await button(page, 'Elegir otra zona').tap()
    await page.getByLabel('Ciudad, barrio o dirección').fill('granada')
    await button(page, 'Buscar').tap()
    await expect(page.getByText('Granada Vieja')).toBeVisible()
  },
  'list from another zone': async (page) => {
    await openLuna(page)
    await button(page, 'Elegir otra zona').tap()
    await page.getByLabel('Ciudad, barrio o dirección').fill('granada')
    await page.getByRole('listitem').first().getByRole('button').tap()
    await expect(button(page, 'Volver a mi ubicación')).toBeVisible()
  },
  'form with several locations': async (page) => {
    await openLuna(page)
    await page.getByText('Café Luna').tap()
    await button(page, 'Editar').tap()
    await expect(button(page, /^Cambiar /)).toHaveCount(3)
    await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
  },
  'repeated location': async (page) => {
    await openLuna(page)
    await page.getByText('Café Luna').tap()
    await button(page, 'Editar').tap()
    await button(page, 'Cambiar Norte 40.455, -3.69').tap()
    await searchLocation(page, '40.417, -3.703')
    await expect(page.getByText('Esta ubicación ya está añadida.')).toBeVisible()
    await expect(page.getByLabel('Zona o dirección')).toHaveValue('Norte')
  },
  'map with a card of a location': async (page) => {
    await fakeMap(page)
    await openLuna(page)
    await button(page, 'Mapa').tap()
    await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
    await button(page, 'Café Luna, Calle Inventada 3, Madrid, Café, pendiente').tap()
    await expect(page.getByRole('listitem')).toHaveCount(1)
  },
  'warning of a similar place': async (page) => {
    await openLuna(page)
    await writeWithLocation(page, '40.5, -3.7', 'Café Luna')
    await expect(button(page, 'Añadir esta ubicación a «Café Luna»')).toBeVisible()
  },
  'form with an error': async (page) => {
    await page.goto('./')
    await writeByHand(page, 'Senda')
    await button(page, 'Más detalles').tap()
    await page.getByLabel('Web').fill('no es una web')
    await button(page, 'Guardar').tap()
    await expect(page.getByLabel('Web')).toHaveAttribute('aria-invalid', 'true')
  },
  details: async (page) => {
    await fillForm(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Café Alfil')
  },
  list: async (page) => {
    await fillForm(page)
    await button(page, 'Sitios').tap()
    await expect(page.getByRole('listitem')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible()
  },
  'nearby list': async (page) => {
    await page.context().grantPermissions(['geolocation'])
    await page.context().setGeolocation({ latitude: 40.413, longitude: -3.7 })
    await fillForm(page)
    await button(page, 'Sitios').tap()
    await expect(page.getByText('330 m')).toBeVisible()
  },
  'search without results': async (page) => {
    await fillForm(page)
    await button(page, 'Sitios').tap()
    await page.getByRole('searchbox').fill('nada')
    await expect(page.getByText('Ningún sitio coincide')).toBeVisible()
  },
  'new place without location permission': async (page) => {
    await page.goto('./')
    await button(page, 'Añadir sitio').tap()
    await button(page, /^Estoy aquí ahora/).tap()
    await expect(page.getByText('Rincones no tiene permiso')).toBeVisible()
  },
  'list with places without data': async (page) => {
    await openWith(page, [{ name: 'Bar', price: 1 }, { name: 'Museo' }])
    await button(page, 'Precio').tap()
    await button(page, '€').tap()
    await button(page, 'Cerrar').tap()
    await expect(page.getByText('Sin dato para este filtro')).toBeVisible()
  },
  filters: async (page) => {
    await openWith(page, [{ name: 'Ruta', cuisine: 'Griega', routeKm: 5, tags: ['otoño'], visited: true }])
    await button(page, 'Filtros').tap()
    // Its category, because another one would hide its tags, its cuisine and its route.
    await button(page, 'Otros').tap()
    await button(page, '3 de 5').tap()
    await expect(button(page, 'otoño')).toBeVisible()
    await expect(button(page, 'Ver 0 sitios y 1 sin dato')).toBeVisible()
  },
  'list for an AI': async (page) => {
    await openWith(page, [{ name: 'Bar', price: 1 }, { name: 'Museo' }])
    await button(page, 'Ajustes').tap()
    await button(page, 'Lista para la IA').tap()
    await button(page, 'Filtros').tap()
    await button(page, '€').tap()
    await button(page, 'Cerrar').tap()
    await button(page, 'Crear la lista').tap()
    await expect(page.getByText('Lista creada con 1 sitio.')).toBeVisible()
  },
  categories: async (page) => {
    await openCategories(page)
    await expect(page.getByRole('listitem')).toHaveCount(12)
  },
  'category with a repeated name': async (page) => {
    await openCategories(page)
    await button(page, 'Café').tap()
    await page.getByLabel('Nombre').fill('bar')
    await expect(page.getByText('Ya hay una categoría')).toBeVisible()
  },
  '"Otros" category': async (page) => {
    await openCategories(page)
    await button(page, 'Otros').tap()
    await expect(page.getByText('por eso no se puede borrar')).toBeVisible()
  },
  'damaged copy': async (page) => {
    await page.goto('./')
    await button(page, 'Ajustes').tap()
    await page.getByLabel('Archivo de la copia').setInputFiles({
      name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from('{'),
    })
    await expect(page.getByRole('alert')).toBeVisible()
  },
  'restore a copy': async (page) => {
    await page.goto('./')
    await button(page, 'Ajustes').tap()
    await page.getByLabel('Archivo de la copia').setInputFiles('tests/fixtures/backup-v1.json')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Restaurar una copia')
  },
  'found locations': async (page) => {
    await searchName(page, photonAnswer({ ...ALFIL, osm_key: 'amenity', osm_value: 'cafe' }, ALFIL))
    await expect(page.getByRole('listitem')).toHaveCount(3)
  },
  'location not found': async (page) => {
    await searchName(page, photonAnswer())
    await expect(page.getByText('No hay resultados.')).toBeVisible()
  },
  'form with a found location': async (page) => {
    await searchName(page, photonAnswer({ ...ALFIL, osm_key: 'amenity', osm_value: 'cafe' }))
    await page.getByRole('listitem').last().getByRole('button').tap()
    await expect(locationOf(page)).toContainText('Calle Inventada 3')
    await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
  },
  map: async (page) => {
    await openMap(page)
  },
  'map with a card': async (page) => {
    await openMap(page)
    await page.getByRole('button', { name: 'Café Alfil, Café, pendiente' }).tap()
    await expect(page.getByRole('listitem')).toHaveCount(1)
  },
  'map with the list of a group': async (page) => {
    await openMap(page)
    await page.getByRole('button', { name: '2 sitios juntos' }).tap()
    await expect(page.getByRole('listitem')).toHaveCount(2)
  },
  ideas: async (page) => {
    await openIdeas(page)
    await expect(page.getByText('Compradas')).toBeVisible()
  },
  'filtered ideas': async (page) => {
    await openIdeas(page)
    await button(page, 'Filtros').tap()
    await button(page, 'Hasta 20 €').tap()
    await button(page, 'Ver 1 idea y 1 sin dato').tap()
    await expect(page.getByText('Sin dato para este filtro')).toBeVisible()
  },
  'filters of the ideas': async (page) => {
    await openIdeas(page)
    await button(page, 'Filtros').tap()
    await button(page, 'Marta').tap()
    await expect(button(page, 'Ver 1 idea y 1 sin dato')).toBeVisible()
  },
  'details of an idea': async (page) => {
    await openIdeas(page)
    await page.getByRole('listitem').first().getByRole('button').tap()
    await expect(page.getByText('Tapa dura')).toBeVisible()
  },
  'form of an idea with an error': async (page) => {
    await openIdeas(page)
    await page.getByRole('listitem').first().getByRole('button').tap()
    await button(page, 'Editar').tap()
    await page.getByLabel('Precio aproximado (€)').fill('barato')
    await page.getByLabel('Para quién').fill('Lu')
    await button(page, 'Guardar').tap()
    await expect(page.getByText('Escribe solo los euros')).toBeVisible()
  },
  'search of a shop': async (page) => {
    await fakeSearch(page, photonAnswer({ name: 'El Peón', city: 'Madrid', lat: 40.41, lng: -3.7, osm_key: 'shop', osm_value: 'games' }))
    await openIdeas(page)
    await page.getByRole('listitem').first().getByRole('button').tap()
    await button(page, 'Editar').tap()
    await button(page, 'Cambiar la tienda').tap()
    await searchLocation(page, 'peon')
    await expect(page.getByRole('listitem')).toHaveCount(1)
  },
  'shop with a code': async (page) => {
    await openIdeas(page)
    await button(page, 'Añadir idea').tap()
    await button(page, 'Añadir tienda').tap()
    await searchLocation(page, 'C875+G4 Madrid')
    await button(page, 'Cambiar de ciudad').tap()
    await expect(page.getByLabel('Nombre de la tienda')).toBeVisible()
  },
  'places and ideas': async (page) => {
    await openIdeas(page)
    await button(page, 'Sitios').tap()
    await expect(page.getByRole('listitem')).toHaveCount(2)
  },
  'map with ideas': async (page) => {
    await fakeMap(page)
    await openIdeas(page)
    await button(page, 'Sitios').tap()
    await button(page, 'Mapa').tap()
    await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
    await page.getByRole('button', { name: 'Libro, Idea, por comprar' }).tap()
    await expect(page.getByRole('listitem')).toHaveCount(1)
  },
  'list with photos': openWithPhotos,
  'ideas with photos': async (page) => {
    await openWithPhotos(page)
    await button(page, 'Ideas').tap()
    await expect(page.locator('.thumbnail img')).toHaveCount(1)
  },
  'details with photos': async (page) => {
    await openWithPhotos(page)
    await page.getByText('Café Alfil').tap()
    await expect(button(page, 'Ver foto 2 a pantalla completa')).toBeVisible()
  },
  'two photos in full screen': async (page) => {
    await openWithPhotos(page)
    await page.getByText('Café Alfil').tap()
    await button(page, 'Ver foto 2 a pantalla completa').tap()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('2 de 2')
  },
  'a photo in full screen': async (page) => {
    await openWithPhotos(page)
    await page.getByText('Libro').tap()
    await button(page, 'Ver foto a pantalla completa').tap()
    await expect(page.getByAltText('Foto 1 de Libro')).toBeVisible()
  },
  'form left without saving, in the list': async (page) => {
    await openWithPhotos(page)
    await writeByHand(page, 'Restaurante de nombre larguísimo junto al río')
    await leaveNewPlace(page)
    await expect(page.getByRole('region', { name: 'Te quedó a medias' })).toBeVisible()
  },
  'form left without saving, in its page': async (page) => {
    await openWithPhotos(page)
    await page.getByText('Café Alfil').tap()
    await button(page, 'Editar').tap()
    await page.getByLabel('Notas').fill('Abre tarde')
    await page.evaluate(() => { history.back() })
    await expect(page.getByRole('region', { name: 'Te quedó a medias' })).toBeVisible()
  },
  'form with photos': async (page) => {
    await openWithPhotos(page)
    await page.getByText('Café Alfil').tap()
    await button(page, 'Editar').tap()
    await expect(button(page, 'Quitar foto 2')).toBeVisible()
  },
  'form with a file that is not a photo': async (page) => {
    await openWithPhotos(page)
    await page.getByText('Libro').tap()
    await button(page, 'Editar').tap()
    await page.getByLabel('Archivo de la foto').setInputFiles({
      name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nada'),
    })
    await expect(page.getByRole('alert')).toBeVisible()
  },
  'copy ready to be saved': async (page) => {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'canShare', { value: () => true })
      Object.defineProperty(Navigator.prototype, 'share', {
        value: () => Promise.reject(new DOMException('Too late', 'NotAllowedError')),
      })
    })
    await openWithPhotos(page)
    await button(page, 'Ajustes').tap()
    await button(page, 'Crear una copia').tap()
    await expect(button(page, 'Guardar la copia')).toBeVisible()
  },
  'restore a copy without photos': async (page) => {
    await openWithPhotos(page)
    await button(page, 'Ajustes').tap()
    await page.getByLabel('Archivo de la copia').setInputFiles('tests/fixtures/backup-v1.json')
    await expect(page.getByText('La copia no lleva fotos')).toBeVisible()
  },
  'map without places, permission or service': async (page) => {
    await page.route((url) => url.hostname !== 'localhost', (route) => route.abort())
    await page.goto('./')
    await button(page, 'Mapa').tap()
    await expect(page.getByText('El mapa no responde ahora')).toBeVisible()
    await expect(page.getByText('Sin permiso de ubicación')).toBeVisible()
  },
}

for (const colorScheme of ['light', 'dark'] as const) {
  for (const [name, open] of Object.entries(SCREENS)) {
    test(`${name} has no accessibility problems in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await open(page)

      const { violations } = await new AxeBuilder({ page }).analyze()

      expect(violations).toEqual([])
    })
  }
}
