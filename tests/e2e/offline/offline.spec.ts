import { expect, test } from '../test'
import { fakeMap, isOutside } from '../fakeMap'
import { locationOf, searchLocation, writeByHand, writeWithLocation } from '../newPlace'
import { openWith } from '../openWith'
import { GREEN, pngFile, readPhoto } from '../photos'
import { DRAWING, isGlobeDrawn } from '../worldMap'

test('opens and works without connection after the first visit', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)

  const response = await page.reload()

  expect(response?.fromServiceWorker()).toBe(true)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sitios')
  await page.getByRole('button', { name: 'Ajustes' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ajustes')
})

test('opens from the home screen without connection', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.close()
  await context.setOffline(true)

  const reopened = await context.newPage()
  await reopened.goto('./')

  await expect(reopened.getByRole('heading', { level: 1 })).toHaveText('Sitios')
})

test('saves a place without connection', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await writeByHand(page, 'Café Alfil')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Café Alfil')
  await page.reload()

  await expect(page.getByRole('listitem')).toHaveText(['Café AlfilOtrosPendiente'])
})

test('adds another location to a saved place from the warning without connection', async ({ page, context }) => {
  await openWith(page, [{ name: 'Café Luna', location: { lat: 40.41, lng: -3.7, label: 'Sol' } }])
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await writeWithLocation(page, '40.5, -3.70', 'cafe luna')
  await expect(page.getByText('Ya tienes un sitio parecido')).toBeVisible()
  await page.getByRole('button', { name: 'Añadir esta ubicación a «Café Luna»' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Café Luna')
  await page.reload()

  await expect(page.getByRole('listitem')).toHaveText(['Café LunaOtros · 2 ubicacionesPendiente'])
})

test('saves an idea with a shop without connection, and it is there with the places', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Ideas' }).click()
  await page.getByRole('button', { name: 'Añadir idea' }).click()
  await page.getByLabel('Nombre').fill('Libro')
  await page.getByRole('button', { name: 'Añadir tienda' }).click()
  await searchLocation(page, 'C875+G4 Madrid, España')
  await page.getByLabel('Nombre de la tienda').fill('El Peón')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Libro')
  await page.reload()

  await expect(page.getByRole('listitem')).toHaveText(['LibroIdeaPor comprar'])
})

test('explains that searching by name needs a connection, and saves the place anyway', async ({ page, context }) => {
  await page.route(isOutside, (route) => route.abort())
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Añadir sitio' }).click()
  await searchLocation(page, 'Café Alfil')
  await expect(page.getByText('Para buscar por el nombre hace falta conexión.')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar «Café Alfil» sin ubicación' }).click()
  await page.getByRole('button', { name: 'Guardar' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Café Alfil')
})

test('reads a Plus Code without connection if its city is in the list, and otherwise says what to do', async ({ page, context }) => {
  await page.route(isOutside, (route) => route.abort())
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Añadir sitio' }).click()
  await searchLocation(page, 'C875+G4 Aldea Inventada')
  await expect(page.getByText(/^«Aldea Inventada» no está en la lista de la app y para buscarlo hace falta conexión\./)).toBeVisible()
  await searchLocation(page, 'C875+G4 Madrid, España')
  await expect(locationOf(page)).toContainText('Plus Code de Madrid, España')
  await page.getByRole('button', { name: 'Atrás' }).click()
  await page.getByRole('button', { name: 'Cancelar' }).click()

  // The country of a place of a trip is known too.
  await page.getByRole('button', { name: 'Viajes' }).click()
  await page.getByRole('button', { name: 'Añadir viaje' }).click()
  await page.getByRole('button', { name: 'Añadir ciudad, país o lugar' }).click()
  await page.getByLabel('Lugar o Plus Code').fill('8CGRC875+G4')
  await page.getByRole('button', { name: 'Buscar', exact: true }).click()
  await expect(page.getByText('País: España')).toBeVisible()
})

test('knows where the user is, searches and filters without connection', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 40.413, longitude: -3.7 })
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await writeWithLocation(page, '40.41, -3.70', 'Café Alfil')
  // There is no map to check it, nor an empty space where it would be.
  await expect(page.getByRole('group', { name: 'Mapa de la ubicación' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: 'Sitios' }).click()
  await page.getByRole('searchbox').fill('cafe')

  await expect(page.getByRole('listitem')).toHaveText(['Café AlfilOtros330 mPendiente'])
  await page.getByRole('button', { name: 'Filtros' }).click()
  await page.getByRole('button', { name: 'Visitados' }).click()
  await expect(page.getByRole('button', { name: 'Ver 0 sitios' })).toBeVisible()
})

test('measures from a city and opens a place without connection', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 40.413, longitude: -3.7 })
  await openWith(page, [{ name: 'Café Alfil', location: { lat: 40.41, lng: -3.7 } }])
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Elegir otra zona' }).click()
  await page.getByLabel('Ciudad, barrio o dirección').fill('granada')
  await page.getByRole('listitem').filter({ hasText: 'España' }).first().getByRole('button').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cerca de Granada')
  await expect(page.getByRole('listitem')).toHaveText([/^Café AlfilOtros3\d\d kmPendiente$/])

  await page.getByRole('listitem').getByRole('button').click()
  await expect(page.getByRole('button', { name: 'Compartir' })).toBeVisible()
  // There is no map, nor an empty space where it would be.
  await expect(page.getByRole('group', { name: 'Mapa de la ubicación' })).toHaveCount(0)
})

test('creates and restores a copy without connection', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await writeByHand(page, 'Café Alfil')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: 'Sitios' }).click()
  await page.getByRole('button', { name: 'Ajustes' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Crear una copia', exact: true }).click(),
  ])

  await page.getByLabel('Archivo de la copia').setInputFiles(await download.path())
  page.once('dialog', (dialog) => { void dialog.accept() })
  await page.getByRole('button', { name: 'Reemplazar todo' }).click()
  await expect(page.getByText('Copia restaurada.')).toBeVisible()
  await page.reload()

  await expect(page.getByRole('listitem')).toHaveText(['Café AlfilOtrosPendiente'])
})

test('adds and sees a photo without connection', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await writeByHand(page, 'Café Alfil')
  await page.getByRole('button', { name: 'Más detalles' }).click()
  await page.getByLabel('Archivo de la foto').setInputFiles(pngFile(GREEN))
  await expect(page.getByAltText('Foto')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Café Alfil')
  await page.reload()

  expect((await readPhoto(page.locator('.thumbnail img'))).color).toEqual(GREEN)
  await page.getByRole('listitem').getByRole('button').click()
  await page.getByRole('button', { name: 'Ver foto a pantalla completa' }).click()
  expect((await readPhoto(page.getByAltText('Foto 1 de Café Alfil'))).color).toEqual(GREEN)
})

test('shows the places on a plain map without connection, and draws it when the connection returns', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 40.413, longitude: -3.7 })
  const calls = await fakeMap(page)
  await openWith(page, [{ name: 'Café Alfil', location: { lat: 40.41, lng: -3.7 } }, { name: 'Museo', location: { lat: 40.42, lng: -3.7 } }])
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.route((url) => url.hostname !== 'localhost', (route) => route.abort())
  await context.setOffline(true)
  await page.reload()

  // It is the first time that the map opens.
  await page.getByRole('button', { name: 'Mapa' }).click()
  await expect(page.getByText('Sin conexión: el mapa no se puede cargar')).toBeVisible()
  const cafe = page.getByRole('button', { name: 'Café Alfil, Otros, pendiente' })
  const before = await cafe.boundingBox()
  await page.getByRole('region', { name: 'Mapa' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await cafe.boundingBox())?.x).toBeLessThan((before?.x ?? 0) - 50)
  await cafe.click()
  await expect(page.getByRole('listitem')).toHaveText(['Café AlfilOtros330 mPendiente'])
  expect(calls).toEqual([])

  const callsAfter = await fakeMap(page)
  await context.setOffline(false)
  await expect(page.getByText('Sin conexión')).toHaveCount(0)
  await expect.poll(() => callsAfter.some((call) => call.includes('/invented/'))).toBe(true)
})

test('adds a trip and sees the summary and the map without connection', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Viajes' }).click()
  await page.getByRole('button', { name: 'Añadir viaje' }).click()
  await page.getByRole('button', { name: 'Añadir ciudad, país o lugar' }).click()
  await page.getByLabel('Lugar o Plus Code').fill('florencia')
  await page.getByRole('listitem').first().getByRole('button').click()
  await page.getByRole('button', { name: 'Hecho' }).click()
  await page.getByRole('button', { name: 'No lo sé' }).click()
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByRole('listitem')).toHaveText(['Florencia 🇮🇹Italia'])

  await page.getByRole('button', { name: 'Resumen' }).click()
  await expect(page.getByText('1 país')).toBeVisible()
  await expect(page.locator('.world-map canvas')).toBeVisible()

  await page.getByRole('button', { name: 'Elegir mi ciudad' }).click()
  await page.getByLabel('Ciudad').fill('madrid')
  await page.getByRole('listitem').first().getByRole('button').click()
  await expect(page.getByText(/^Florencia, 1\d\d\d km$/)).toBeVisible()
})

test('marks a province and sees the globe and the picture to share without connection', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Viajes' }).click()
  await page.getByRole('button', { name: 'Países' }).click()
  await page.getByRole('button', { name: 'Portugal, visitado' }).click()
  await page.getByRole('button', { name: 'Resumen' }).click()
  await page.getByRole('button', { name: /^España por provincias/ }).click()
  await page.getByRole('button', { name: 'Teruel' }).click()
  await expect(page.getByText('1 de 50 provincias · 1 de 17 comunidades')).toBeVisible()
  await expect(page.locator('.spain-map path.visited')).toHaveCount(1)
  await page.getByRole('button', { name: 'Resumen' }).click()
  await expect(page.getByText('2 países')).toBeVisible()

  await page.getByRole('button', { name: 'Imagen para compartir' }).click()
  await expect(page.getByRole('img', { name: /^Mapa del mundo con 2 países/ })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await page.getByRole('button', { name: 'Ampliar' }).click()
  await page.getByRole('button', { name: 'Globo' }).click()
  await expect.poll(() => isGlobeDrawn(page), DRAWING).toBe(true)
})

test('creates the list for an AI without connection', async ({ page, context }) => {
  await openWith(page, [{ name: 'Café Alfil', notes: 'Prestan tableros' }])
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('button', { name: 'Ajustes' }).click()
  await page.getByRole('button', { name: 'Lista para la IA' }).click()
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Crear la lista' }).click()])

  await expect(page.getByText('Lista creada con 1 sitio.')).toBeVisible()
})
