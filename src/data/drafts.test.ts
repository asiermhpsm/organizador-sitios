import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { samplePhoto } from '../../tests/fixtures/photos'
import type { Draft } from '../domain/draft'
import { db } from './database'
import { deleteDraft, draftsDb, openDraft, readDrafts, saveDraft, saveDraftPhotos } from './drafts'

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }) })

afterEach(async () => {
  vi.useRealTimers()
  await draftsDb.delete()
  await draftsDb.open()
})

const sample = (id: string, name = id): Omit<Draft, 'savedAt'> => ({
  id, kind: 'place', written: { form: { name }, texts: {}, photos: [] }, before: { form: { name: '' }, texts: {}, photos: [] },
})

test('returns the latest draft first, with the last thing written in each one', async () => {
  vi.setSystemTime(1000)
  await saveDraft(sample('one'))
  vi.setSystemTime(2000)
  await saveDraft(sample('two'))
  expect((await readDrafts()).map(({ id }) => id)).toEqual(['two', 'one'])

  vi.setSystemTime(3000)
  await saveDraft(sample('one', 'Bar'))

  expect(await readDrafts()).toEqual([{ ...sample('one', 'Bar'), savedAt: 3000 }, { ...sample('two'), savedAt: 2000 }])
})

test('opens a draft with its photos, or without any', async () => {
  const photo = samplePhoto()
  await saveDraft(sample('one'))
  await saveDraft(sample('two'))
  await saveDraftPhotos('one', [photo])
  const drafts = await readDrafts()
  const open = (id: string) => openDraft(drafts.find((draft) => draft.id === id) ?? drafts[0])

  expect((await open('one')).added).toEqual([photo])
  expect(await open('two')).toMatchObject({ ...sample('two'), added: [] })
})

test('forgets only one draft, with its photos', async () => {
  for (const id of ['one', 'two']) {
    await saveDraft(sample(id))
    await saveDraftPhotos(id, [samplePhoto()])
  }

  await deleteDraft('one')
  await deleteDraft('missing')

  expect((await readDrafts()).map(({ id }) => id)).toEqual(['two'])
  expect(await draftsDb.photos.toCollection().primaryKeys()).toEqual(['two'])
})

test('writes nothing in the saved data', async () => {
  await saveDraft(sample('one'))
  await saveDraftPhotos('one', [samplePhoto()])

  expect(await db.places.count()).toBe(0)
  expect(await db.photos.count()).toBe(0)
  expect(db.tables.map(({ name }) => name)).not.toContain('drafts')
  expect(db.verno).toBe(4)
})
