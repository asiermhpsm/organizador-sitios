import { expect, test, type Page } from '../test'
import { ALFIL, ALFIL_FAR, photonAnswer } from '../../fixtures/photon'
import { fakeMap } from '../fakeMap'
import { fakeSearch } from '../fakeSearch'
import { leaveNewPlace, locationOf, searchLocation, writeByHand, writeWithLocation } from '../newPlace'
import { openWith, saveDirectly } from '../openWith'
import { MEADOW, savePhotosDirectly, SUNSET } from '../photos'
import { DRAWING, isGlobeDrawn, isWorldDrawn } from '../worldMap'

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

/** A place with three locations, two of them with a zone. */
const LUNA = {
  id: 'luna', name: 'Café Luna', categoryId: 'cafe', price: 1, rating: 4,
  location: { lat: 40.417, lng: -3.703, label: 'Calle Inventada 3, Madrid' },
  moreLocations: [{ lat: 40.455, lng: -3.69, label: 'Norte' }, { lat: 40.405, lng: -3.695 }],
}

/** Waits until all the pieces of a map are drawn. */
async function waitForMap(page: Page): Promise<void> {
  await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
  await page.waitForLoadState('networkidle')
}

/** Adds the place with several locations to the list. */
async function addLuna(page: Page): Promise<void> {
  await saveDirectly(page, [LUNA], [])
  await expect(page.getByText('3 ubicaciones')).toBeVisible()
  await expect(page.getByText('330 m')).toBeVisible()
}

/** Saves the ideas as well and opens their tab. */
async function openIdeas(page: Page): Promise<void> {
  await saveDirectly(page, [], IDEAS)
  await expect(page.getByText('330 m')).toBeVisible()
  await button(page, 'Ideas').tap()
}

/** Adds places and ideas with one and two photos, among those that have none. */
async function addPhotos(page: Page): Promise<void> {
  const night = { id: 'night', sky: '#1d2a4d', ground: '#0e1626' }
  await savePhotosDirectly(page, [SUNSET, MEADOW, night, { ...MEADOW, id: 'field' }])
  await saveDirectly(page, [
    { id: 'bar', name: 'Bar El Farolillo', categoryId: 'bar', location: { lat: 40.416, lng: -3.7 }, photos: [SUNSET.id, night.id] },
    { id: 'park', name: 'Parque', categoryId: 'nature', visited: true, location: { lat: 40.46, lng: -3.7 }, photos: [MEADOW.id] },
  ], [
    { name: 'Lámina', recipients: ['Marta'], price: 25, location: { lat: 40.42, lng: -3.7 }, photos: ['field'] },
    { name: 'Dado personalizado', recipients: ['Luis'], price: 12.5 },
  ])
  await expect(page.locator('.thumbnail img')).toHaveCount(3)
  await expect(page.getByText('330 m').first()).toBeVisible()
}

/** Starts a new place by searching this name, with this answer. */
async function searchName(page: Page, name: string, answer: object): Promise<void> {
  await fakeSearch(page, answer)
  await button(page, 'Añadir sitio').tap()
  await searchLocation(page, name)
}

/** Measures the distances from this city of Spain. */
async function chooseZone(page: Page, name: string): Promise<void> {
  await button(page, 'Elegir otra zona').tap()
  await page.getByLabel('Ciudad, barrio o dirección').fill(name)
  await page.getByRole('listitem').filter({ hasText: 'España' }).first().getByRole('button').tap()
  await expect(button(page, 'Volver a mi ubicación')).toBeVisible()
}

/** Opens the map and waits until all its pieces are drawn. */
async function openMap(page: Page): Promise<void> {
  const calls = await fakeMap(page)
  await button(page, 'Mapa').tap()
  await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
  await expect.poll(() => calls.some((call) => call.includes('/invented/'))).toBe(true)
  await page.waitForLoadState('networkidle')
}

const city = (name: string, country: string, lat: number, lng: number) => ({ name, country, location: { lat, lng } })
const TRIPS = [
  {
    countries: ['IT'], dates: { start: '2025-10-05', end: '2025-10-10' },
    cities: [city('Roma', 'IT', 41.89, 12.48), city('Florencia', 'IT', 43.78, 11.25)],
  },
  { countries: ['JP'], dates: { start: '2025-04', end: '2025-04' }, cities: [city('Tokio', 'JP', 35.69, 139.69)], name: 'Cerezos' },
  { countries: ['IT', 'VA'], dates: { start: '2018', end: '2018' }, cities: [city('Roma', 'IT', 41.89, 12.48)] },
  { countries: ['PT', 'GL', 'BR'] },
]

/** Trip without a name and with too many cities to write them all. */
const ROUTE = {
  countries: ['CH', 'AT', 'DE'], dates: { start: '2025-07', end: '2025-07' },
  cities: [city('Zúrich', 'CH', 47.37, 8.55), city('Viena', 'AT', 48.21, 16.37), city('Berlín', 'DE', 52.52, 13.41)],
}

/** Countries to visit and provinces marked by hand. */
const MARKS = [
  ...['PE', 'IS', 'NZ'].map((id) => ({ id, state: 'wanted' })),
  ...['ES-M', 'ES-TF', 'ES-TE', 'ES-ML'].map((id) => ({ id, state: 'visited' })),
]

/** Opens a part of the tab of the trips, with some of them saved. */
async function openTrips(page: Page, part: string, trips: object[] = TRIPS, marks: object[] = []): Promise<void> {
  await saveDirectly(page, [], [], trips, marks)
  await button(page, 'Viajes').tap()
  await page.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name: part }).tap()
}

/** Opens a trip with a photo, stars and notes. */
async function openTripWithExtras(page: Page): Promise<void> {
  await savePhotosDirectly(page, [SUNSET])
  await openTrips(page, 'Viajes', [
    { ...TRIPS[0], photos: [SUNSET.id], rating: 4, notes: 'Dormir cerca del río.\nVolver en primavera.' }, TRIPS[1],
  ])
  await expect(page.locator('.thumbnail img')).toBeVisible()
  await page.getByText('Roma y Florencia').tap()
  await expect(page.locator('.photos img')).toBeVisible()
}

/** Opens a trip with a name and chooses two places for it. */
async function openTripWithPlaces(page: Page): Promise<void> {
  await openTrips(page, 'Viajes')
  await page.getByText('Cerezos').tap()
  await button(page, 'Añadir sitios').tap()
  await page.getByRole('listitem').nth(0).getByRole('button').tap()
  await page.getByRole('listitem').nth(1).getByRole('button').tap()
  await button(page, 'Guardar').tap()
  await expect(page.getByRole('listitem')).toHaveCount(2)
}

/** Waits until the map of the countries is painted. */
async function waitForWorld(page: Page): Promise<void> {
  await expect.poll(() => isWorldDrawn(page), DRAWING).toBe(true)
}

/** Starts a trip with a city and opens the search again, with this text. */
async function searchDestination(page: Page, text: string): Promise<void> {
  await button(page, 'Viajes').tap()
  await button(page, 'Añadir viaje').tap()
  await button(page, 'Añadir ciudad, país o lugar').tap()
  await page.getByLabel('Lugar o Plus Code').fill('florencia')
  await page.getByRole('listitem').first().getByRole('button').tap()
  await page.getByLabel('Lugar o Plus Code').fill(text)
}

/** Leaves each screen ready for its picture. All of them start in the list, with the places above. */
const SCREENS: Record<string, (page: Page) => Promise<void>> = {
  list: async () => { /* It is the first screen. */ },
  place: async (page) => {
    await page.getByText('Café Alfil').tap()
    await waitForMap(page)
  },
  'zone-search': async (page) => {
    await fakeSearch(page, photonAnswer(
      { name: 'Barrio Inventado', city: 'Madrid', country: 'España', lat: 40.43, lng: -3.69, osm_key: 'place', osm_value: 'neighbourhood' },
    ))
    await button(page, 'Elegir otra zona').tap()
    await page.getByLabel('Ciudad, barrio o dirección').fill('barrio')
    await button(page, 'Buscar').tap()
    await expect(page.getByText('Barrio Inventado')).toBeVisible()
  },
  'list-from-a-zone': async (page) => { await chooseZone(page, 'toledo') },
  'list-from-a-long-zone': async (page) => { await chooseZone(page, 'san sebastian de los reyes') },
  'map-from-a-zone': async (page) => {
    await chooseZone(page, 'toledo')
    await openMap(page)
  },
  form: async (page) => {
    await page.getByText('Café Alfil').tap()
    await button(page, 'Editar').tap()
    await waitForMap(page)
  },
  'found-locations': async (page) => {
    await searchName(page, 'Café Alfil', photonAnswer(
      { ...ALFIL, osm_key: 'amenity', osm_value: 'cafe' },
      { street: 'Calle Inventada', housenumber: '3', city: 'Madrid', country: 'España', lat: 40.411, lng: -3.7 },
      { ...ALFIL, name: 'Asociación Cultural Amigos del Café Alfil y de los Juegos de Mesa', lat: 40.43, osm_key: 'office', osm_value: 'association' },
      ALFIL_FAR,
    ))
    await expect(page.getByRole('listitem')).toHaveCount(5)
  },
  'location-not-found': async (page) => {
    await searchName(page, 'Cascada Inventada', photonAnswer())
    await expect(page.getByText('No hay resultados.')).toBeVisible()
  },
  'chosen-location': async (page) => {
    await searchName(page, 'libreria', photonAnswer({ ...ALFIL, name: 'Librería Inventada', osm_key: 'shop', osm_value: 'books' }))
    await page.getByRole('listitem').getByRole('button').tap()
    await expect(locationOf(page)).toBeVisible()
    await waitForMap(page)
  },
  'new-place': async (page) => { await button(page, 'Añadir sitio').tap() },
  'new-place-by-hand': async (page) => {
    await writeByHand(page, '')
    await button(page, 'Ver todas').tap()
  },
  'new-place-details': async (page) => {
    await writeWithLocation(page, '40.5, -3.7', 'Mirador Inventado')
    await button(page, 'Más detalles').tap()
    await button(page, 'Añadir otra ubicación').scrollIntoViewIfNeeded()
    await waitForMap(page)
  },
  'list-with-locations': addLuna,
  'place-with-locations': async (page) => {
    await addLuna(page)
    await page.getByText('Café Luna').tap()
    await expect(page.getByRole('link', { name: /^Cómo llegar a / })).toHaveCount(3)
    await waitForMap(page)
  },
  'form-with-locations': async (page) => {
    await addLuna(page)
    await page.getByText('Café Luna').tap()
    await button(page, 'Editar').tap()
    await waitForMap(page)
  },
  'change-location': async (page) => {
    await addLuna(page)
    await page.getByText('Café Luna').tap()
    await button(page, 'Editar').tap()
    await button(page, 'Cambiar Norte 40.455, -3.69').tap()
    await expect(page.getByLabel('Zona o dirección')).toHaveValue('Norte')
  },
  'map-card-with-location': async (page) => {
    await addLuna(page)
    await page.getByRole('searchbox').fill('luna')
    await openMap(page)
    await button(page, 'Café Luna, Calle Inventada 3, Madrid, Café, pendiente').tap()
    await expect(page.getByRole('listitem')).toHaveCount(1)
  },
  'similar-place': async (page) => {
    await addLuna(page)
    await writeWithLocation(page, '40.5, -3.7', 'Café Luna')
    await expect(button(page, 'Añadir esta ubicación a «Café Luna»')).toBeVisible()
    await waitForMap(page)
  },
  'similar-places': async (page) => {
    await addLuna(page)
    await saveDirectly(page, [{ id: 'other-luna', name: 'Café Luna', visited: true, location: { lat: 40.6, lng: -3.7 } }], [])
    await expect(page.getByText('330 m')).toBeVisible()
    await writeWithLocation(page, '40.5, -3.7', 'Café Luna')
    await expect(page.getByText('Ya tienes sitios parecidos')).toBeVisible()
    await waitForMap(page)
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
  'shop-search': async (page) => {
    await fakeSearch(page, photonAnswer(
      { name: 'Librería El Peón', street: 'Calle Inventada', housenumber: '3', city: 'Madrid', lat: 40.409, lng: -3.7, osm_key: 'shop', osm_value: 'books' },
      { name: 'El Peón', city: 'Madrid', lat: 40.43, lng: -3.7, osm_key: 'shop', osm_value: 'games' },
    ))
    await openIdeas(page)
    await page.getByText('Libro de aperturas').tap()
    await button(page, 'Editar').tap()
    await button(page, 'Cambiar la tienda').tap()
    await searchLocation(page, 'peon')
    await expect(page.getByRole('listitem')).toHaveCount(2)
  },
  'shop-with-a-code': async (page) => {
    await openIdeas(page)
    await button(page, 'Añadir idea').tap()
    await page.getByLabel('Nombre').fill('Juego de ajedrez')
    await button(page, 'Añadir tienda').tap()
    await searchLocation(page, 'C875+G4 Madrid, España')
    await expect(page.getByLabel('Nombre de la tienda')).toBeVisible()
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
  'list-with-photos': addPhotos,
  'ideas-with-photos': async (page) => {
    await addPhotos(page)
    await button(page, 'Ideas').tap()
    await expect(page.locator('.thumbnail img')).toHaveCount(1)
  },
  'map-card-with-photo': async (page) => {
    await addPhotos(page)
    await openMap(page)
    await page.getByRole('button', { name: 'Parque, Naturaleza, visitado' }).tap()
    await expect(page.locator('.thumbnail img')).toHaveCount(1)
  },
  'place-with-two-photos': async (page) => {
    await addPhotos(page)
    await page.getByText('Bar El Farolillo').tap()
    await expect(button(page, 'Ver foto 2 a pantalla completa')).toBeVisible()
    await waitForMap(page)
  },
  'place-with-a-photo': async (page) => {
    await addPhotos(page)
    await page.getByText('Parque').tap()
    await expect(button(page, 'Ver foto a pantalla completa')).toBeVisible()
    await waitForMap(page)
  },
  photo: async (page) => {
    await addPhotos(page)
    await page.getByText('Bar El Farolillo').tap()
    await button(page, 'Ver foto 1 a pantalla completa').tap()
    await expect(page.getByAltText('Foto 1 de Bar El Farolillo')).toBeInViewport({ ratio: 0.99 })
  },
  'form-with-photos': async (page) => {
    await addPhotos(page)
    await page.getByText('Bar El Farolillo').tap()
    await button(page, 'Editar').tap()
    await waitForMap(page)
    await button(page, 'Quitar foto 2').scrollIntoViewIfNeeded()
  },
  'form-with-a-photo': async (page) => {
    await addPhotos(page)
    await page.getByText('Lámina').tap()
    await button(page, 'Editar').tap()
    await button(page, 'Añadir foto').scrollIntoViewIfNeeded()
  },
  'restore-without-photos': async (page) => {
    await addPhotos(page)
    await button(page, 'Ajustes').tap()
    await page.getByLabel('Archivo de la copia').setInputFiles('tests/fixtures/backup-v1.json')
    await expect(page.getByText('La copia no lleva fotos')).toBeVisible()
  },
  'no-trips': async (page) => { await button(page, 'Viajes').tap() },
  'travel-summary': async (page) => {
    await openTrips(page, 'Resumen')
    await waitForWorld(page)
  },
  'travel-facts': async (page) => {
    await openTrips(page, 'Resumen')
    await button(page, 'Elegir mi ciudad para saber lo más lejos de casa').tap()
    await page.getByLabel('Ciudad').fill('madrid')
    await page.getByRole('listitem').first().getByRole('button').tap()
    await button(page, 'Cambiar mi ciudad (Madrid)').scrollIntoViewIfNeeded()
  },
  'home-search': async (page) => {
    await openTrips(page, 'Resumen')
    await button(page, 'Elegir mi ciudad para saber lo más lejos de casa').tap()
    await page.getByLabel('Ciudad').fill('gran')
    await expect(page.getByRole('listitem').first()).toBeVisible()
  },
  trips: async (page) => { await openTrips(page, 'Viajes', [...TRIPS, ROUTE]) },
  trip: async (page) => {
    await openTrips(page, 'Viajes')
    await page.getByText('Roma y Florencia').tap()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Roma y Florencia')
  },
  'trip-with-places': async (page) => {
    await openTripWithPlaces(page)
  },
  'trip-places': async (page) => {
    await openTripWithPlaces(page)
    await button(page, 'Añadir o quitar sitios').tap()
  },
  'place-with-trips': async (page) => {
    await openTripWithPlaces(page)
    await page.getByRole('listitem').first().getByRole('button').tap()
    await waitForMap(page)
    await page.getByText('Viajes en los que lo visitaste').scrollIntoViewIfNeeded()
  },
  countries: async (page) => { await openTrips(page, 'Países') },
  country: async (page) => {
    await openTrips(page, 'Países')
    await page.getByLabel('Buscar un país').fill('italia')
    await page.getByRole('listitem').getByRole('button').last().tap()
    await waitForWorld(page)
  },
  'country-without-visits': async (page) => {
    await openTrips(page, 'Países')
    await button(page, 'Francia').tap()
    await waitForWorld(page)
  },
  'world-map': async (page) => {
    await openTrips(page, 'Resumen')
    await button(page, 'Ampliar').tap()
    // Otherwise it would be the map of the summary.
    await expect(page.getByText('Toca un país')).toBeVisible()
    await waitForWorld(page)
  },
  'world-map-by-years': async (page) => {
    await openTrips(page, 'Resumen')
    await button(page, 'Ampliar').tap()
    await button(page, 'Por años').tap()
    await waitForWorld(page)
  },
  globe: async (page) => {
    await openTrips(page, 'Resumen', TRIPS, MARKS)
    await button(page, 'Ampliar').tap()
    await expect(page.getByText('Toca un país')).toBeVisible()
    await button(page, 'Globo').tap()
    await expect.poll(() => isGlobeDrawn(page), DRAWING).toBe(true)
  },
  'summary-links': async (page) => {
    await openTrips(page, 'Resumen', TRIPS, MARKS)
    await button(page, 'Imagen para compartir').scrollIntoViewIfNeeded()
  },
  provinces: async (page) => {
    const spain = { countries: ['ES'], cities: [city('Granada', 'ES', 37.18, -3.6)], dates: { start: '2019', end: '2019' } }
    await openTrips(page, 'Resumen', [spain], MARKS)
    await page.getByRole('button', { name: /^España por provincias/ }).tap()
    await expect(page.getByText('4 de 50 provincias')).toBeVisible()
  },
  share: async (page) => {
    await openTrips(page, 'Resumen', TRIPS, MARKS)
    await button(page, 'Imagen para compartir').tap()
    await expect(page.getByRole('img', { name: /^Mapa del mundo con/ })).toBeVisible()
  },
  'countries-to-visit': async (page) => {
    await openTrips(page, 'Países', TRIPS, MARKS)
    await button(page, 'Quiero ir').tap()
    await expect(page.getByRole('listitem')).toHaveCount(3)
  },
  'country-to-visit': async (page) => {
    await openTrips(page, 'Países', TRIPS, MARKS)
    await button(page, 'Quiero ir').tap()
    await page.getByRole('listitem').getByRole('button').last().tap()
    await waitForWorld(page)
  },
  'trip-with-extras': async (page) => { await openTripWithExtras(page) },
  'trip-form-with-extras': async (page) => {
    await openTripWithExtras(page)
    await button(page, 'Editar').tap()
    await expect(page.getByAltText('Foto', { exact: true })).toBeVisible()
    await page.getByLabel('Notas').scrollIntoViewIfNeeded()
  },
  'trip-form': async (page) => {
    await searchDestination(page, '')
    await button(page, 'Hecho').tap()
    await button(page, 'Año').tap()
    await button(page, 'Más detalles').tap()
  },
  'plus-code': async (page) => {
    await writeWithLocation(page, 'C875+G4 Madrid', 'Museo Inventado')
    await waitForMap(page)
  },
  'plus-code-cities': async (page) => {
    await writeWithLocation(page, 'C875+G4 Madrid', 'Museo Inventado')
    await button(page, 'Cambiar de ciudad').tap()
    await expect(button(page, 'Madrid, Colombia')).toBeVisible()
    await waitForMap(page)
  },
  'unread-plus-code': async (page) => {
    // Nobody knows the invented town.
    await fakeSearch(page, photonAnswer())
    await button(page, 'Añadir sitio').tap()
    await searchLocation(page, 'C875+G4 Aldea Inventada')
    await expect(page.getByText(/^No encuentro «Aldea Inventada»/)).toBeVisible()
  },
  'other-place-search': async (page) => {
    await fakeSearch(page, photonAnswer(
      { name: 'Aldea Inventada', state: 'Lacio', country: 'Italia', countrycode: 'IT', lat: 42, lng: 13, type: 'city' },
      { name: 'Cascada Inventada', state: 'Lacio', country: 'Italia', countrycode: 'IT', lat: 42, lng: 13, type: 'other', osm_key: 'waterway', osm_value: 'waterfall' },
    ))
    await searchDestination(page, 'inventada')
    await button(page, 'Buscar').tap()
    await expect(page.getByRole('listitem')).toHaveCount(2)
  },
  'other-place-code': async (page) => {
    await searchDestination(page, 'C875+G4 Madrid')
    await button(page, 'Buscar').tap()
    await page.getByLabel('Nombre del lugar').fill('Mirador Inventado')
  },
  'trip-with-other-places': async (page) => {
    const waterfall = { ...city('Cascada Inventada', 'IT', 42.01, 13.01), kind: 'place' }
    await openTrips(page, 'Viajes', [{ countries: ['IT'], cities: [city('Roma', 'IT', 41.89, 12.48), city('Siena', 'IT', 43.32, 11.33), waterfall] }])
    await page.getByText('Roma y 2 lugares más').tap()
    await expect(page.getByText('Otros lugares')).toBeVisible()
  },
  'destination-search': async (page) => {
    await searchDestination(page, 'gran')
    await expect(page.getByRole('listitem').first()).toBeVisible()
  },
  'left-without-saving': async (page) => {
    await writeByHand(page, 'Mirador Inventado')
    await leaveNewPlace(page)
    await expect(page.getByRole('region', { name: 'Te quedó a medias' })).toBeVisible()
  },
  settings: async (page) => { await button(page, 'Ajustes').tap() },
  'place-list': async (page) => {
    await button(page, 'Ajustes').tap()
    await button(page, 'Lista para la IA').tap()
  },
  'filtered-place-list': async (page) => {
    await button(page, 'Ajustes').tap()
    await button(page, 'Lista para la IA').tap()
    await button(page, 'Filtros').tap()
    await button(page, '€').tap()
    await button(page, 'Cerrar').tap()
    await expect(page.getByText('Sin incluir: 2 sitios')).toBeVisible()
  },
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
