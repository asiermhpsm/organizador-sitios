import { render, screen, waitFor, within } from '@testing-library/react'
import { userEvent as events } from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import oldBackup from '../../tests/fixtures/backup-v1.json'
import { fakeGeolocation } from '../../tests/fixtures/geolocation'
import { sampleIdea } from '../../tests/fixtures/ideas'
import { samplePlace } from '../../tests/fixtures/places'
import { db } from '../data/database'
import { createBackup, parseBackup } from '../domain/backup'
import { INITIAL_CATEGORIES } from '../domain/category'
import type { Place } from '../domain/place'
import { useAppUpdate } from '../platform/appUpdate'
import { saveFile } from '../platform/files'
import { App } from './App'

vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))
vi.mock('../platform/files', () => ({ saveFile: vi.fn() }))

beforeEach(() => {
  fakeGeolocation()
  vi.mocked(useAppUpdate).mockReturnValue({ available: true, apply: vi.fn() })
})

afterEach(async () => {
  await db.delete()
  await db.open()
})

// Without pauses between keys. The files are chosen even if `accept` would hide them.
const userEvent = events.setup({ delay: null, applyAccept: false })

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const rows = () => screen.queryAllByRole('listitem').map((row) => row.textContent)
const drawing = (name: string) => within(screen.getByRole('group', { name: 'Dibujo' })).getByRole('button', { name })

/** Opens the settings with these places saved. */
async function openSettings(...places: Partial<Place>[]) {
  await db.places.bulkAdd(places.map(samplePlace))
  render(<App />)
  await screen.findByRole('heading', { level: 1 })
  await press('Ajustes')
}

async function openCategories(...places: Partial<Place>[]) {
  await openSettings(...places)
  await press('Categorías')
}

const chooseFile = (content: string) =>
  userEvent.upload(field('Archivo de la copia'), new File([content], 'copia.json', { type: 'application/json' }))

/** Contents of a backup with these places. */
const backupOf = (...places: Partial<Place>[]) =>
  createBackup({ places: places.map(samplePlace), ideas: [], categories: INITIAL_CATEGORIES }, Date.parse('2026-12-20T18:30:00'))

test('lists the categories and returns to the settings', async () => {
  await openCategories()

  expect(rows()).toEqual(INITIAL_CATEGORIES.map(({ name }) => name))
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  await press('Ajustes')
  expect(await heading('Ajustes')).toBeInTheDocument()
})

test('adds a category with its drawing and offers it for the places', async () => {
  await openCategories()

  await press('Nueva')
  expect(await heading('Nueva categoría')).toBeInTheDocument()
  expect(button('Guardar')).toBeDisabled()
  expect(drawing('Tres puntos')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('button', { name: 'Borrar categoría' })).not.toBeInTheDocument()
  await userEvent.type(field('Nombre'), '  Hoteles ')
  await userEvent.click(drawing('Cama'))
  expect(drawing('Cama')).toHaveAttribute('aria-pressed', 'true')
  expect(drawing('Tres puntos')).toHaveAttribute('aria-pressed', 'false')
  await press('Guardar')

  await heading('Categorías')
  await waitFor(() => { expect(rows().slice(-2)).toEqual(['Hoteles', 'Otros']) })
  expect(await db.categories.toArray()).toContainEqual(expect.objectContaining({ name: 'Hoteles', icon: 'bed' }))
  await press('Ajustes')
  await press('Añadir sitio')
  expect(button('Hoteles')).toBeInTheDocument()
})

test('edits a category starting from its data', async () => {
  await openCategories()

  await press('Café')
  expect(await heading('Editar categoría')).toBeInTheDocument()
  expect(field('Nombre')).toHaveValue('Café')
  expect(drawing('Taza')).toHaveAttribute('aria-pressed', 'true')
  await userEvent.clear(field('Nombre'))
  expect(button('Guardar')).toBeDisabled()
  await userEvent.type(field('Nombre'), 'CAFÉ')
  await userEvent.click(drawing('Libro'))
  await press('Guardar')

  await waitFor(() => { expect(rows()[2]).toBe('CAFÉ') })
  expect(await db.categories.get('cafe')).toEqual({ id: 'cafe', name: 'CAFÉ', icon: 'book', order: 2 })
})

test('cancelling changes nothing, and the new version waits while writing', async () => {
  await openCategories()
  expect(button('Actualizar')).toBeInTheDocument()

  await press('Café')
  expect(screen.queryByRole('button', { name: 'Actualizar' })).not.toBeInTheDocument()
  await userEvent.type(field('Nombre'), ' cambiado')
  await press('Cancelar')

  expect(rows()).toEqual(INITIAL_CATEGORIES.map(({ name }) => name))
})

test('does not allow two categories with the same name', async () => {
  await openCategories()
  await press('Nueva')

  await userEvent.type(field('Nombre'), 'cafe')

  expect(field('Nombre')).toBeInvalid()
  expect(field('Nombre')).toHaveAccessibleDescription('Ya hay una categoría con este nombre.')
  expect(button('Guardar')).toBeDisabled()
  await userEvent.type(field('Nombre'), 's')
  expect(field('Nombre')).toBeValid()
  expect(button('Guardar')).toBeEnabled()
})

test.each([
  [0, 'No la usa ningún sitio.'],
  [1, 'Su sitio pasará a «Otros».'],
  [3, 'Sus 3 sitios pasarán a «Otros».'],
])('before deleting a category with %i places, tells what will happen', async (count, effect) => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await openCategories({ categoryId: 'bar' }, ...Array.from({ length: count }, () => ({ categoryId: 'cafe' })))
  await press('Café')

  await press('Borrar categoría')

  expect(confirm).toHaveBeenCalledExactlyOnceWith(`¿Borrar «Café»? ${effect}`)
  expect(await heading('Editar categoría')).toBeInTheDocument()
  expect(await db.categories.count()).toBe(12)
})

test('deleting a category moves its places to "Otros" and removes it from the filters', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  await db.places.bulkAdd([{ name: 'Alfil', categoryId: 'cafe' }, { name: 'Barra', categoryId: 'bar' }].map(samplePlace))
  render(<App />)
  await heading('Sitios')
  await press('Filtros')
  await press('Café')
  await press('Bar')
  await press(/^Ver/)
  await press('Ajustes')
  await press('Categorías')
  await press('Café')

  await press('Borrar categoría')

  await heading('Categorías')
  await waitFor(() => { expect(rows()).not.toContain('Café') })
  await press('Ajustes')
  await press('Sitios')
  expect(button('Filtros (1)')).toBeInTheDocument()
  expect(rows()).toEqual(['BarraBarPendiente'])
  await press('Filtros (1)')
  await press('Limpiar')
  await press(/^Ver/)
  expect(rows()).toEqual(['AlfilOtrosPendiente', 'BarraBarPendiente'])
})

test('"Otros" can be renamed, but not deleted', async () => {
  await openCategories()

  await press('Otros')

  expect(screen.getByText(/por eso no se puede borrar/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Borrar categoría' })).not.toBeInTheDocument()
  await userEvent.clear(field('Nombre'))
  await userEvent.type(field('Nombre'), 'Varios')
  await press('Guardar')
  await waitFor(() => { expect(rows().at(-1)).toBe('Varios') })
})

test('keeps what was written when a category cannot be saved or deleted', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  await openCategories()
  await press('Café')
  await userEvent.type(field('Nombre'), 's')

  vi.spyOn(db.categories, 'update').mockRejectedValueOnce(new Error('Disk full'))
  await press('Guardar')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar. Inténtalo de nuevo.')
  expect(field('Nombre')).toHaveValue('Cafés')

  vi.spyOn(db, 'transaction').mockRejectedValueOnce(new Error('Disk full'))
  await press('Borrar categoría')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido borrar. Inténtalo de nuevo.')

  await press('Guardar')
  await heading('Categorías')
})

test('creates a copy of everything, named with the date', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-22T09:00:00') })
  vi.mocked(saveFile).mockResolvedValue(true)
  await openSettings({ id: 'one', name: 'Alfil' })

  await press('Crear una copia')
  vi.useRealTimers()

  expect(await screen.findByText('Copia creada con 1 sitio.')).toBeInTheDocument()
  const [file] = vi.mocked(saveFile).mock.calls[0]
  expect([file.name, file.type]).toEqual(['rincones-2026-12-22.json', 'application/json'])
  expect(parseBackup(await file.text())).toEqual({
    backup: {
      createdAt: new Date('2026-12-22T09:00:00').getTime(),
      places: await db.places.toArray(),
      ideas: [],
      categories: INITIAL_CATEGORIES,
    },
  })
})

test('says nothing when the copy is cancelled, and warns when it fails', async () => {
  await openSettings()
  vi.mocked(saveFile).mockResolvedValueOnce(true)
  await press('Crear una copia')
  expect(await screen.findByText('Copia creada con 0 sitios.')).toBeInTheDocument()

  vi.mocked(saveFile).mockResolvedValueOnce(false)
  await press('Crear una copia')
  expect(screen.queryByText(/Copia creada/)).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  vi.mocked(saveFile).mockRejectedValueOnce(new Error('No space'))
  await press('Crear una copia')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido crear la copia.')
})

test('the restore button opens the file picker', async () => {
  await openSettings()
  const opened = vi.fn()
  field('Archivo de la copia').addEventListener('click', opened)

  await press('Restaurar una copia')

  expect(opened).toHaveBeenCalledOnce()
})

test('shows what the copy has and does nothing if it is cancelled', async () => {
  await openSettings({ name: 'Mío' })

  await chooseFile(backupOf({ name: 'Uno' }, { name: 'Dos' }))

  await heading('Restaurar una copia')
  expect(screen.getAllByRole('definition').map((value) => value.textContent)).toEqual([
    '20 de diciembre de 2026 a las 18:30', '2 sitios', '1 sitio',
  ])
  await press('Cancelar')
  expect(await heading('Ajustes')).toBeInTheDocument()
  expect((await db.places.toArray()).map(({ name }) => name)).toEqual(['Mío'])
})

test('counts the ideas of both sides as soon as one has any', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await db.ideas.bulkAdd([sampleIdea(), sampleIdea()])
  await openSettings({ name: 'Mío' })

  vi.mocked(saveFile).mockResolvedValue(true)
  await press('Crear una copia')
  expect(await screen.findByText('Copia creada con 1 sitio y 2 ideas.')).toBeInTheDocument()

  await chooseFile(backupOf({ name: 'Uno' }))
  await heading('Restaurar una copia')
  expect(screen.getAllByRole('definition').slice(1).map((value) => value.textContent)).toEqual([
    '1 sitio y 0 ideas', '1 sitio y 2 ideas',
  ])
  await press('Reemplazar todo')
  expect(confirm).toHaveBeenCalledExactlyOnceWith(
    '¿Reemplazar todo? Se borrará lo que tienes ahora (1 sitio y 2 ideas). No se puede deshacer.',
  )
})

test('restores the ideas and shows them all, without search or filters', async () => {
  await db.ideas.add(sampleIdea({ name: 'Mía', createdAt: 2 }))
  await openSettings()
  await press('Ideas')
  await userEvent.type(screen.getByRole('searchbox'), 'mia')
  await press('Filtros')
  await press('Por comprar')
  await press('Cerrar')
  await press('Ajustes')
  await chooseFile(createBackup(
    { places: [], ideas: [sampleIdea({ name: 'Copiada', bought: true })], categories: INITIAL_CATEGORIES }, 1,
  ))
  await heading('Restaurar una copia')

  await press('Mezclar con lo que tengo')

  expect(await screen.findByText('Copia restaurada.')).toBeInTheDocument()
  await press('Ideas')
  expect(rows()).toEqual(['Mía', 'Copiada'])
})

test('merges the copy and shows every place, without search or filters', async () => {
  await db.places.add(samplePlace({ name: 'Mío' }))
  render(<App />)
  await heading('Sitios')
  await userEvent.type(screen.getByRole('searchbox'), 'mio')
  await press('Pendientes')
  await press('Ajustes')
  await chooseFile(backupOf({ name: 'Copiado', visited: true }))
  await heading('Restaurar una copia')

  await press('Mezclar con lo que tengo')

  expect(await screen.findByText('Copia restaurada.')).toBeInTheDocument()
  await press('Sitios')
  expect(rows()).toEqual(['CopiadoOtrosVisitado', 'MíoOtrosPendiente'])
})

test('replaces everything only after confirming', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  await openSettings({ name: 'Mío' })
  await chooseFile(backupOf({ name: 'Copiado' }))
  await heading('Restaurar una copia')

  await press('Reemplazar todo')
  expect(confirm).toHaveBeenLastCalledWith(
    '¿Reemplazar todo? Se borrará lo que tienes ahora (1 sitio). No se puede deshacer.',
  )
  expect((await db.places.toArray()).map(({ name }) => name)).toEqual(['Mío'])

  await press('Reemplazar todo')
  await heading('Ajustes')
  await press('Sitios')
  expect(rows()).toEqual(['CopiadoOtrosPendiente'])
})

test('warns when the copy cannot be restored, and allows trying again', async () => {
  await openSettings({ name: 'Mío' })
  await chooseFile(backupOf({ name: 'Copiado' }))
  await heading('Restaurar una copia')
  vi.spyOn(db, 'transaction').mockRejectedValueOnce(new Error('Disk full'))

  await press('Mezclar con lo que tengo')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido restaurar. No se ha cambiado nada.')
  expect(await db.places.count()).toBe(1)

  await press('Mezclar con lo que tengo')
  await heading('Ajustes')
  expect(await db.places.count()).toBe(2)
})

test.each([
  ['damaged', () => backupOf({ name: 'Copiado' }).slice(0, -9), 'Este archivo no es una copia de Rincones o está dañado.'],
  ['of a later version', () => '{"app":"rincones","format":99}', 'Esta copia es de una versión más nueva de Rincones.'],
])('rejects a file that is %s, and accepts a good one afterwards', async (_case, content, message) => {
  await openSettings({ name: 'Mío' })

  await chooseFile(content())
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
  expect((await db.places.toArray()).map(({ name }) => name)).toEqual(['Mío'])

  await chooseFile(backupOf())
  expect(await heading('Restaurar una copia')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('a copy made before the ideas existed leaves them as they are when it is merged', async () => {
  await db.ideas.add(sampleIdea({ name: 'Mía' }))
  await openSettings()

  await chooseFile(JSON.stringify(oldBackup))
  await heading('Restaurar una copia')
  await press('Mezclar con lo que tengo')

  await heading('Ajustes')
  expect((await db.ideas.toArray()).map(({ name }) => name)).toEqual(['Mía'])
  expect(await db.places.toArray()).toEqual(oldBackup.places)
})

test('warns when the file cannot be read', async () => {
  await openSettings()
  vi.spyOn(File.prototype, 'text').mockRejectedValueOnce(new Error('Gone'))

  await chooseFile('')

  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido leer el archivo.')
})

test('without readable data it offers no copy, because it would be empty', async () => {
  vi.spyOn(db.places, 'toArray').mockRejectedValue(new Error('Unreadable'))
  render(<App />)
  await heading('Sitios')

  await press('Ajustes')

  expect(await heading('Ajustes')).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('No se han podido leer tus sitios.')
  expect(screen.queryByRole('button', { name: 'Crear una copia' })).not.toBeInTheDocument()
})
