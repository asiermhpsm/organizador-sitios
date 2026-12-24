import { afterEach, expect, test } from 'vitest'
import { samplePhoto } from '../../tests/fixtures/photos'
import type { Photo } from '../domain/photo'
import { db } from './database'
import { addIdea, deleteIdea, setBought, updateIdea } from './ideas'
import { deletePhotos, putPhotos, readImage, readPhotos } from './photos'
import { addPlace, deletePlace, setRating, setVisited, updatePlace } from './places'

afterEach(async () => {
  await db.delete()
  await db.open()
})

const [ONE, TWO, THREE] = [samplePhoto('1'), samplePhoto('2'), samplePhoto('3')]
const DATA = { name: 'Bar', categoryId: 'bar', tags: [], visited: false, recipients: [], occasions: [], bought: false }

/** Everything that is saved about photos. */
async function savedPhotos(): Promise<Photo[]> {
  const ids = await db.photos.toCollection().primaryKeys()
  expect(await db.thumbnails.toCollection().primaryKeys()).toEqual(ids)
  return readPhotos(ids)
}

const failWith = (message: string) => () => { throw new Error(message) }

test('reads a photo, or fails if it does not exist', async () => {
  await putPhotos([ONE, TWO])

  expect(await readImage('2')).toEqual(TWO.image)
  expect(await readPhotos(['2', '1'])).toEqual([TWO, ONE])
  await expect(readImage('3')).rejects.toThrow('Photo 3 does not exist')
  await expect(readPhotos(['1', '3'])).rejects.toThrow('Photo 3 does not exist')
})

test('a photo without its thumbnail is not read as if it were whole', async () => {
  await putPhotos([ONE])
  await db.thumbnails.clear()

  await expect(readPhotos(['1'])).rejects.toThrow('Photo 1 does not exist')
})

test('deletes only the given photos', async () => {
  await putPhotos([ONE, TWO])

  await deletePhotos()
  expect(await savedPhotos()).toEqual([ONE, TWO])
  await deletePhotos(['1'])
  expect(await savedPhotos()).toEqual([TWO])
})

test.each([
  ['place', { table: db.places, add: addPlace, update: updatePlace, remove: deletePlace }],
  ['idea', { table: db.ideas, add: addIdea, update: updateIdea, remove: deleteIdea }],
])('the photos of a %s', async (_kind, { table, add, update, remove }) => {
  const owner = async (id: string) => (await table.get(id))?.photos

  // It is saved with only the photos that it keeps.
  const id = await add(DATA, { ids: ['1'], added: [ONE, TWO] })
  const other = await add(DATA, { ids: ['3'], added: [THREE] })
  expect(await owner(id)).toEqual(['1'])
  expect(await savedPhotos()).toEqual([ONE, THREE])

  // Another one is added, and it becomes the main one.
  await update(id, DATA, { ids: ['2', '1'], added: [TWO] })
  expect(await owner(id)).toEqual(['2', '1'])
  expect(await savedPhotos()).toEqual([ONE, TWO, THREE])

  // Editing without saying anything about the photos keeps them.
  await update(id, { ...DATA, name: 'Otro' })
  expect(await owner(id)).toEqual(['2', '1'])

  // One is removed.
  await update(id, DATA, { ids: ['1'], added: [] })
  expect(await owner(id)).toEqual(['1'])
  expect(await savedPhotos()).toEqual([ONE, THREE])

  // A photo that does not exist is not saved.
  await expect(update(id, DATA, { ids: ['1', 'missing'], added: [TWO] })).rejects.toThrow('A photo does not exist')
  expect(await owner(id)).toEqual(['1'])

  // Without photos there is no field, so that "no data" is always an absent field.
  await update(id, DATA, { ids: [], added: [] })
  expect(await table.get(id)).not.toHaveProperty('photos')
  expect(await savedPhotos()).toEqual([THREE])

  // Deleting it deletes only its own photos.
  await update(id, DATA, { ids: ['1'], added: [ONE] })
  await remove(id)
  expect(await savedPhotos()).toEqual([THREE])
  expect(await owner(other)).toEqual(['3'])
})

test('the changes made from the details keep the photos', async () => {
  const place = await addPlace(DATA, { ids: ['1'], added: [ONE] })
  const idea = await addIdea(DATA, { ids: ['2'], added: [TWO] })

  await setVisited(place, true)
  await setRating(place, 4)
  await setBought(idea, true)

  expect(await db.places.get(place)).toMatchObject({ photos: ['1'], visited: true, rating: 4 })
  expect(await db.ideas.get(idea)).toMatchObject({ photos: ['2'], bought: true })
})

test('if there is no room for a photo, neither the place nor its other photos change', async () => {
  const id = await addPlace(DATA, { ids: ['1'], added: [ONE] })
  const before = await db.places.get(id)
  const fail = failWith('Disk full')
  db.thumbnails.hook('creating', fail)

  await expect(addPlace(DATA, { ids: ['2'], added: [TWO] })).rejects.toThrow('Disk full')
  await expect(updatePlace(id, { ...DATA, name: 'Otro' }, { ids: ['2'], added: [TWO] })).rejects.toThrow('Disk full')
  db.thumbnails.hook('creating').unsubscribe(fail)

  expect(await db.places.toArray()).toEqual([before])
  expect(await savedPhotos()).toEqual([ONE])
})

test('if a place cannot be deleted, its photos stay', async () => {
  const id = await addPlace(DATA, { ids: ['1'], added: [ONE] })
  const fail = failWith('Broken')
  db.places.hook('deleting', fail)

  await expect(deletePlace(id)).rejects.toThrow('Broken')
  db.places.hook('deleting').unsubscribe(fail)

  expect(await db.places.get(id)).toMatchObject({ photos: ['1'] })
  expect(await savedPhotos()).toEqual([ONE])
})
