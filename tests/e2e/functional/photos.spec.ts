import { readFile, writeFile } from 'node:fs/promises'
import { expect, test, type Page } from '../test'
import { fakeMap } from '../fakeMap'
import { createOldDatabase, OLD_DATABASES, readDatabase } from '../oldDatabase'
import { writeByHand } from '../newPlace'
import { openWith } from '../openWith'
import { BLUE, cameraFile, GREEN, pngFile, readPhoto, RED, savePhotosDirectly } from '../photos'

test.describe.configure({ mode: 'parallel' })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const rows = (page: Page) => page.getByRole('listitem')
const thumbnail = (page: Page) => page.locator('.thumbnail img')
const detailPhotos = (page: Page) => page.getByRole('button', { name: /^Ver foto/ }).locator('img')

type File = Awaited<ReturnType<typeof cameraFile>>

/** Chooses a file with the button of the form, as the user would. */
async function choosePhoto(page: Page, file: File): Promise<void> {
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), button(page, 'Añadir foto').tap()])
  expect(picker.isMultiple()).toBe(false)
  await picker.setFiles(file)
}

/** Adds a place with these photos and leaves its details open. */
async function addPlace(page: Page, ...files: File[]): Promise<void> {
  await page.goto('./')
  await writeByHand(page, 'Café Alfil')
  await button(page, 'Más detalles').tap()
  for (const [i, file] of files.entries()) {
    await choosePhoto(page, file)
    await expect(page.getByAltText(/^Foto/)).toHaveCount(i + 1)
  }
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Café Alfil')
}

test('the places and ideas of version 2 are all there', async ({ page }) => {
  await createOldDatabase(page, 2)

  await page.goto('./')

  await expect(rows(page).first()).toBeVisible()
  expect(await readDatabase(page)).toEqual({ ...OLD_DATABASES[2], photos: [], thumbnails: [], trips: [], marks: [], settings: [] })
})

test('two photos are added, seen in the list and the details, changed and removed', async ({ page }) => {
  await addPlace(page, pngFile(RED), pngFile(BLUE, 3200, 800))
  expect(await readPhoto(detailPhotos(page).first())).toEqual({ size: [400, 300], color: RED })
  expect(await readPhoto(detailPhotos(page).last())).toEqual({ size: [1600, 400], color: BLUE })

  await button(page, 'Sitios').tap()
  expect(await readPhoto(thumbnail(page))).toEqual({ size: [168, 168], color: RED })
  await page.reload()
  expect(await readPhoto(thumbnail(page))).toEqual({ size: [168, 168], color: RED })

  await rows(page).getByRole('button').tap()
  await button(page, 'Editar').tap()
  await expect(button(page, 'Añadir foto')).toHaveCount(0)
  await button(page, 'Hacer principal la foto 2').tap()
  await button(page, 'Guardar').tap()
  await expect.poll(async () => (await readPhoto(detailPhotos(page).first())).color).toEqual(BLUE)
  await button(page, 'Sitios').tap()
  await expect.poll(async () => (await readPhoto(thumbnail(page))).color).toEqual(BLUE)

  await rows(page).getByRole('button').tap()
  await button(page, 'Editar').tap()
  await button(page, 'Quitar foto 1').tap()
  await button(page, 'Cancelar').tap()
  await expect(detailPhotos(page)).toHaveCount(2)
  await button(page, 'Editar').tap()
  await button(page, 'Quitar foto 1').tap()
  await choosePhoto(page, pngFile(GREEN))
  await expect(page.getByAltText('Foto 2')).toBeVisible()
  await button(page, 'Guardar').tap()
  await expect(title(page)).toHaveText('Café Alfil')
  expect((await readPhoto(detailPhotos(page).first())).color).toEqual(RED)
  expect((await readPhoto(detailPhotos(page).last())).color).toEqual(GREEN)
  const { photos, thumbnails } = await readDatabase(page)
  expect([photos.length, thumbnails.length]).toEqual([2, 2])

  await button(page, 'Editar').tap()
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Borrar sitio').tap()
  await expect(page.getByText('Todavía no hay sitios.')).toBeVisible()
  expect(await readDatabase(page)).toMatchObject({ places: [], photos: [], thumbnails: [] })
})

test('a photo of the camera is saved upright, without its hidden data', async ({ page }) => {
  await page.goto('./')
  const file = await cameraFile(page)
  // The file does have what must be lost.
  expect(file.buffer.includes('Camara Inventada')).toBe(true)

  await addPlace(page, file)

  const image = detailPhotos(page)
  expect(await readPhoto(image, 0.75, 0.25)).toEqual({ size: [300, 400], color: RED })
  for (const [x, y] of [[0.25, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
    expect((await readPhoto(image, x, y)).color).toEqual(BLUE)
  }
  const { photos, thumbnails } = await readDatabase(page) as Record<string, { bytes: number[] }[]>
  for (const { bytes } of [...photos, ...thumbnails]) {
    const content = Buffer.from(bytes)
    expect([...content.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff])
    expect(['Camara', 'Exif', '2026:12:24'].filter((hidden) => content.includes(hidden))).toEqual([])
  }
})

test('a file that is not an image is explained, and the form stays as it was', async ({ page }) => {
  await page.goto('./')
  await writeByHand(page, 'Café Alfil')
  await button(page, 'Más detalles').tap()

  await choosePhoto(page, { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nada') })

  await expect(page.getByRole('alert')).toHaveText('No se ha podido leer esta foto. Prueba con otra.')
  await choosePhoto(page, pngFile(RED))
  await expect(page.getByAltText('Foto')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByLabel('Nombre')).toHaveValue('Café Alfil')
})

test('the photos open in full screen and pass from one to the other', async ({ page }) => {
  await addPlace(page, pngFile(RED), pngFile(GREEN, 300, 900))

  await button(page, 'Ver foto 2 a pantalla completa').tap()
  await expect(title(page)).toHaveText('2 de 2')
  await expect(page.getByAltText('Foto 2 de Café Alfil')).toBeInViewport({ ratio: 0.99 })
  await expect(page.getByAltText('Foto 1 de Café Alfil')).not.toBeInViewport()
  await expect(button(page, 'Sitios')).toHaveCount(0)

  await page.getByRole('group', { name: 'Fotos de Café Alfil' }).evaluate((strip) => { strip.scrollTo({ left: 0 }) })
  await expect(title(page)).toHaveText('1 de 2')
  await expect(page.getByAltText('Foto 1 de Café Alfil')).toBeInViewport({ ratio: 0.99 })
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0)

  await button(page, 'Cerrar').tap()
  await expect(title(page)).toHaveText('Café Alfil')
})

test('an idea has its photo in its tab, among the places and in the card of the map', async ({ page, context }) => {
  await fakeMap(page)
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 40.413, longitude: -3.7 })
  await openWith(page, [], [{ name: 'Libro', location: { lat: 40.41, lng: -3.7 } }])
  await button(page, 'Ideas').tap()
  await rows(page).getByRole('button').tap()
  await button(page, 'Editar').tap()
  await choosePhoto(page, pngFile(GREEN))
  await expect(page.getByAltText('Foto')).toBeVisible()
  await button(page, 'Guardar').tap()
  await expect(detailPhotos(page)).toHaveCount(1)

  await button(page, 'Ideas').tap()
  expect((await readPhoto(thumbnail(page))).color).toEqual(GREEN)
  await button(page, 'Sitios').tap()
  expect((await readPhoto(thumbnail(page))).color).toEqual(GREEN)
  await button(page, 'Mapa').tap()
  await page.getByRole('button', { name: 'Libro, Idea, por comprar' }).tap()
  expect((await readPhoto(thumbnail(page))).color).toEqual(GREEN)
})

/** Creates a copy with this button, and returns its name and contents. */
async function createCopy(page: Page, name = 'Crear una copia') {
  await button(page, 'Ajustes').tap()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, name).tap()])
  await expect(page.getByText(/^Copia creada con/)).toBeVisible()
  return { name: download.suggestedFilename(), content: await readFile(await download.path()) }
}

async function chooseCopy(page: Page, buffer: Buffer): Promise<void> {
  await button(page, 'Ajustes').tap()
  await page.getByLabel('Archivo de la copia').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer })
  await expect(title(page)).toHaveText('Restaurar una copia')
}

test('a new phone recovers the photos from the copy, byte by byte', async ({ page, browser, baseURL }) => {
  await addPlace(page, pngFile(RED), pngFile(BLUE))
  await button(page, 'Sitios').tap()
  const copy = await createCopy(page)
  expect(copy.name).not.toContain('sin-fotos')

  const context = await browser.newContext({ baseURL })
  const phone = await context.newPage()
  await phone.goto('./')
  await chooseCopy(phone, copy.content)
  await expect(phone.getByRole('definition').nth(1)).toHaveText('1 sitio y 2 fotos')
  await button(phone, 'Mezclar con lo que tengo').tap()
  await expect(phone.getByText('Copia restaurada.')).toBeVisible()
  await phone.reload()

  expect((await readPhoto(thumbnail(phone))).color).toEqual(RED)
  expect(await readDatabase(phone)).toEqual(await readDatabase(page))
  await context.close()
})

test('a copy without photos does not lose those of the phone when it replaces everything', async ({ page }) => {
  await addPlace(page, pngFile(RED), pngFile(BLUE))
  await button(page, 'Sitios').tap()
  const copy = await createCopy(page, 'Crear una copia sin fotos')
  expect(copy.name).toContain('sin-fotos')
  expect(copy.content.length).toBeLessThan(5000)
  const before = await readDatabase(page)

  await chooseCopy(page, copy.content)
  await expect(page.getByRole('definition').nth(1)).toHaveText('1 sitio, sin fotos')
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Reemplazar todo').tap()
  await expect(page.getByText('Copia restaurada.')).toBeVisible()

  expect(await readDatabase(page)).toEqual(before)
  await button(page, 'Sitios').tap()
  expect((await readPhoto(thumbnail(page))).color).toEqual(RED)
})

test('if the phone refuses to share the copy because it took long, another press shares it', async ({ page }) => {
  await page.addInitScript(() => {
    const shared: string[] = []
    Object.assign(window, { shared })
    Object.defineProperty(Navigator.prototype, 'canShare', { value: () => true })
    Object.defineProperty(Navigator.prototype, 'share', {
      value: ({ files }: { files: File[] }) => {
        shared.push(files[0].name)
        return shared.length === 1 ? Promise.reject(new DOMException('Too late', 'NotAllowedError')) : Promise.resolve()
      },
    })
  })
  await addPlace(page, pngFile(RED))
  await button(page, 'Sitios').tap()
  await button(page, 'Ajustes').tap()

  await button(page, 'Crear una copia').tap()
  await expect(page.getByText('La copia está lista.')).toBeVisible()
  await expect(button(page, 'Guardar la copia')).toBeInViewport({ ratio: 1 })
  await button(page, 'Guardar la copia').tap()

  await expect(page.getByText('Copia creada con 1 sitio y 1 foto.')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toHaveLength(2)
})

test('everything fits the screen, even with long names', async ({ page }) => {
  const overflow = () => page.evaluate(() => [...document.querySelectorAll('main, main > *, .row, html')]
    .reduce((sum, box) => sum + (box.matches('.viewer-strip') ? 0 : Math.max(0, box.scrollWidth - box.clientWidth)), 0))
  await openWith(page, [])
  await savePhotosDirectly(page, [{ id: 'a', sky: '#fff', ground: '#000' }, { id: 'b', sky: '#fff', ground: '#000' }])
  await openWith(page, [{ name: 'larguísimo'.repeat(12), tags: ['muy'], photos: ['a', 'b'] }])
  await expect(thumbnail(page)).toBeVisible()
  expect(await thumbnail(page).boundingBox()).toMatchObject({ width: 52, height: 52 })
  expect(await overflow()).toBe(0)

  await rows(page).getByRole('button').tap()
  await expect(detailPhotos(page)).toHaveCount(2)
  expect(await overflow()).toBe(0)
  await detailPhotos(page).first().tap()
  await expect(title(page)).toHaveText('1 de 2')
  expect(await overflow()).toBe(0)
  await button(page, 'Cerrar').tap()

  await button(page, 'Editar').tap()
  expect(await overflow()).toBe(0)
  for (const name of ['Hacer principal la foto 2', 'Quitar foto 1', 'Quitar foto 2']) {
    expect((await button(page, name).boundingBox())?.height).toBeGreaterThanOrEqual(44)
  }
})

test.describe('with 1,000 places with a photo', () => {
  test.use({ permissions: ['geolocation'], geolocation: { latitude: 40, longitude: -3.7 } })

  test('opens and searches the list without delay', { tag: '@speed' }, async ({ page }) => {
    // Safari for Windows needs a minute only to save them.
    test.setTimeout(180_000)
    await openWith(page, [])
    await savePhotosDirectly(page, Array.from({ length: 1000 }, (_, i) => (
      { id: `photo-${String(i)}`, sky: `hsl(${String(i % 360)} 60% 60%)`, ground: `hsl(${String(i % 90)} 40% 30%)` }
    )))
    await openWith(page, Array.from({ length: 1000 }, (_, i) => ({
      name: `Sitio ${String(i)}`, location: { lat: 41 - i / 1000, lng: -3.7 }, photos: [`photo-${String(i)}`],
    })))
    await expect(thumbnail(page)).toHaveCount(1000)

    // From opening the app until all the rows are there, and the thumbnails in sight can be seen.
    await page.addInitScript(() => {
      const check = () => {
        const images = [...document.querySelectorAll<HTMLImageElement>('.thumbnail img')]
        if (images.length === 1000 && images.slice(0, 8).every(({ naturalWidth }) => naturalWidth > 0)) {
          Object.assign(window, { opening: performance.now() })
        } else requestAnimationFrame(check)
      }
      check()
    })
    await page.reload()
    const readOpening = () => page.evaluate(() => (window as { opening?: number }).opening)
    await expect.poll(readOpening, { timeout: 30_000 }).toBeDefined()
    const opening = await readOpening() ?? Infinity
    // Milliseconds from writing until the list has this many rows and they are drawn.
    const search = (text: string, count: number) => page.getByRole('searchbox').evaluate((box: HTMLInputElement, [value, expected]) =>
      new Promise<number>((resolve) => {
        const start = performance.now()
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(box, value)
        box.dispatchEvent(new Event('input', { bubbles: true }))
        const check = () => {
          if (document.querySelectorAll('li').length === expected) resolve(performance.now() - start)
          else requestAnimationFrame(check)
        }
        requestAnimationFrame(check)
      }), [text, count] as const)
    // The last one is loaded when it is reached.
    await rows(page).last().scrollIntoViewIfNeeded()
    expect((await readPhoto(thumbnail(page).last())).size).toEqual([168, 168])
    const some = await search('sitio 77', 19)
    const all = await search('', 1000)
    test.info().annotations.push({ type: 'times', description: [opening, some, all].map(Math.round).join(', ') })

    expect(opening).toBeLessThan(5000)
    expect(Math.max(some, all)).toBeLessThan(1000)
  })
})

test('creates and restores a copy with 120 photos in a reasonable time', { tag: '@speed' }, async ({ page }) => {
  test.slow()
  await openWith(page, [])
  // Photos of the size of the real ones: 0.3 MB of noise after the start of a JPEG file.
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('rincones')
    request.onerror = () => { reject(new Error('The database did not open')) }
    request.onsuccess = () => {
      const transaction = request.result.transaction(['photos', 'thumbnails'], 'readwrite')
      const noise = (size: number) => {
        const bytes = new Uint8Array(size)
        for (let start = 0; start < size; start += 65536) crypto.getRandomValues(bytes.subarray(start, start + 65536))
        bytes.set([0xff, 0xd8, 0xff])
        return bytes
      }
      for (let i = 0; i < 120; i += 1) {
        transaction.objectStore('photos').add({ id: `photo-${String(i)}`, bytes: noise(340_000) })
        transaction.objectStore('thumbnails').add({ id: `photo-${String(i)}`, bytes: noise(10_000) })
      }
      transaction.oncomplete = () => {
        request.result.close()
        resolve()
      }
    }
  }))
  await openWith(page, Array.from({ length: 60 }, (_, i) => (
    { name: `Sitio ${String(i)}`, photos: [`photo-${String(i * 2)}`, `photo-${String(i * 2 + 1)}`] }
  )))
  await expect(rows(page)).toHaveCount(60)

  let start = Date.now()
  const copy = await createCopy(page)
  const creating = Date.now() - start
  await expect(page.getByText('Copia creada con 60 sitios y 120 fotos.')).toBeVisible()
  expect(copy.content.length).toBeGreaterThan(50_000_000)

  const path = test.info().outputPath('copy.json')
  await writeFile(path, copy.content)
  start = Date.now()
  await page.getByLabel('Archivo de la copia').setInputFiles(path)
  await expect(title(page)).toHaveText('Restaurar una copia')
  page.once('dialog', (dialog) => { void dialog.accept() })
  await button(page, 'Reemplazar todo').tap()
  await expect(page.getByText('Copia restaurada.')).toBeVisible({ timeout: 30_000 })
  const restoring = Date.now() - start
  test.info().annotations.push({ type: 'times', description: `${String(creating)}, ${String(restoring)}` })

  expect(Math.max(creating, restoring)).toBeLessThan(15_000)
})
