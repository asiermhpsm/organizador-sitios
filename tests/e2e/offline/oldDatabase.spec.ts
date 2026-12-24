import { expect, test } from '@playwright/test'
import { createOldDatabase, OLD_DATABASES, readDatabase } from '../oldDatabase'
import { pngFile, RED } from '../photos'

test('opens the places of version 1 without losing anything', async ({ page }) => {
  await createOldDatabase(page, 1)

  await page.goto('./')

  await expect(page.getByRole('listitem')).toHaveCount(2)
  expect(await readDatabase(page)).toEqual({ ...OLD_DATABASES[1], ideas: [], photos: [], thumbnails: [] })
})

test('opens the places and ideas of version 2 without losing anything, and they can have photos', async ({ page }) => {
  await createOldDatabase(page, 2)

  await page.goto('./')

  await expect(page.getByRole('listitem').first()).toBeVisible()
  expect(await readDatabase(page)).toEqual({ ...OLD_DATABASES[2], photos: [], thumbnails: [] })

  await page.getByRole('listitem').first().getByRole('button').click()
  await page.getByRole('button', { name: 'Editar' }).click()
  await page.getByLabel('Archivo de la foto').setInputFiles(pngFile(RED))
  await expect(page.getByAltText('Foto')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: 'Ver foto a pantalla completa' })).toBeVisible()
  const saved = await readDatabase(page)
  expect([saved.places.length, saved.ideas, saved.photos.length]).toEqual([2, OLD_DATABASES[2].ideas, 1])
})
