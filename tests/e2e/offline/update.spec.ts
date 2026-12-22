import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { preview, type PreviewServer } from 'vite'

const URL = 'http://localhost:4318/organizador-sitios/'

let folder: string
let server: PreviewServer

/** Copies the build as the old version, and again with what a new deployment changes. */
async function createVersions(): Promise<void> {
  for (const name of ['old', 'new']) {
    await cp('dist', join(folder, name), { recursive: true })
    await replaceInFile(join(folder, name, 'index.html'), /(name="version" content=")[^"]*/, name)
  }
  await replaceInFile(join(folder, 'new', 'sw.js'), /(url:"index\.html",revision:")[^"]*/, 'new')
}

/** Replaces what follows the captured prefix, which must appear in the file. */
async function replaceInFile(path: string, pattern: RegExp, value: string): Promise<void> {
  const content = await readFile(path, 'utf8')
  if (!pattern.test(content)) throw new Error(`${String(pattern)} not found in ${path}`)
  await writeFile(path, content.replace(pattern, `$1${value}`))
}

/** Replaces the served files, as a deployment does. */
async function publish(version: string): Promise<void> {
  await rm(join(folder, 'site'), { recursive: true, force: true })
  await cp(join(folder, version), join(folder, 'site'), { recursive: true })
}

/** Simulates leaving the app and coming back. */
async function returnToApp(page: Page): Promise<void> {
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
}

const version = (page: Page) => page.locator('meta[name="version"]')
const updateButton = (page: Page) => page.getByRole('button', { name: 'Actualizar' })

test.beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'rincones-'))
  await createVersions()
})

test.beforeEach(async () => {
  await publish('old')
  server = await preview({
    logLevel: 'warn',
    build: { outDir: join(folder, 'site') },
    preview: { port: 4318, strictPort: true },
  })
})

test.afterEach(async () => { await server.close() })
test.afterAll(async () => { await rm(folder, { recursive: true, force: true }) })

for (const session of ['first', 'later']) {
  test(`updates when asked in the ${session} session, keeping the places`, async ({ page }) => {
    await page.goto(URL)
    await page.evaluate(() => navigator.serviceWorker.ready)
    if (session === 'later') await page.reload()
    await page.getByRole('button', { name: 'Añadir sitio' }).click()
    await page.getByLabel('Nombre').fill('Café Alfil')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Café Alfil')
    await expect(updateButton(page)).toBeHidden()

    await publish('new')
    await returnToApp(page)
    await expect(updateButton(page)).toBeVisible()
    await expect(version(page)).toHaveAttribute('content', 'old')
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await updateButton(page).click()

    await expect(version(page)).toHaveAttribute('content', 'new')
    await expect(page.getByRole('listitem')).toHaveText(['Café AlfilOtrosPendiente'])
    await expect(updateButton(page)).toBeHidden()
  })
}

test('keeps the old version, and the notice, until the user updates', async ({ page }) => {
  await page.goto(URL)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await publish('new')
  await returnToApp(page)
  await expect(updateButton(page)).toBeVisible()

  await page.reload()

  await expect(version(page)).toHaveAttribute('content', 'old')
  await expect(updateButton(page)).toBeVisible()
})
