import { expect, test } from '@playwright/test'
import { createOldDatabase, OLD_DATABASES, readDatabase } from '../oldDatabase'
import { pngFile, RED } from '../photos'

test('opens the places of version 1 without losing anything', async ({ page }) => {
  await createOldDatabase(page, 1)

  await page.goto('./')

  await expect(page.getByRole('listitem')).toHaveCount(2)
  expect(await readDatabase(page)).toEqual({
    ...OLD_DATABASES[1], ideas: [], photos: [], thumbnails: [], trips: [], marks: [], settings: [],
  })
})

test('opens the places and ideas of version 2 without losing anything, and they can have photos', async ({ page }) => {
  await createOldDatabase(page, 2)

  await page.goto('./')

  await expect(page.getByRole('listitem').first()).toBeVisible()
  expect(await readDatabase(page)).toEqual({ ...OLD_DATABASES[2], photos: [], thumbnails: [], trips: [], marks: [], settings: [] })

  await page.getByRole('listitem').first().getByRole('button').click()
  await page.getByRole('button', { name: 'Editar' }).click()
  await page.getByLabel('Archivo de la foto').setInputFiles(pngFile(RED))
  await expect(page.getByAltText('Foto')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: 'Ver foto a pantalla completa' })).toBeVisible()
  const saved = await readDatabase(page)
  expect([saved.places.length, saved.ideas, saved.photos.length]).toEqual([2, OLD_DATABASES[2].ideas, 1])
})

test('opens the photos of version 3 without losing anything, and countries can be marked', async ({ page }) => {
  await createOldDatabase(page, 3)

  await page.goto('./')

  await expect(page.getByRole('listitem').first()).toBeVisible()
  expect(await readDatabase(page)).toEqual({ ...OLD_DATABASES[3], trips: [], marks: [], settings: [] })

  await page.getByRole('button', { name: 'Viajes' }).click()
  await page.getByRole('button', { name: 'Países' }).click()
  await page.getByRole('button', { name: 'Italia, visitado' }).click()
  await expect(page.getByRole('button', { name: 'Italia, visitado' })).toHaveAttribute('aria-pressed', 'true')
  expect(await readDatabase(page)).toMatchObject({ ...OLD_DATABASES[3], marks: [{ id: 'IT', state: 'visited' }] })
})
