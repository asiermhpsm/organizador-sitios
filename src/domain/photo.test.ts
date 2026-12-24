import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { sampleJpeg, samplePhoto } from '../../tests/fixtures/photos'
import {
  addPhoto, centerSquare, isJpeg, makeMainPhoto, MAX_PHOTOS, MAX_TRIP_PHOTOS, photoIds, reduceSize, removePhoto, withoutPhotos,
  withPhotosOf, type PhotoChange,
} from './photo'

test.each([
  ['a landscape one', [4000, 3000], [1600, 1200]],
  ['a portrait one', [3000, 4000], [1200, 1600]],
  ['a square one', [2000, 2000], [1600, 1600]],
  ['one of the exact size', [1600, 900], [1600, 900]],
  ['a small one, without enlarging it', [640, 480], [640, 480]],
  ['a very long one, without losing its height', [16000, 2], [1600, 1]],
])('reduces %s', (_case, [width, height], [newWidth, newHeight]) => {
  expect(reduceSize({ width, height }, 1600)).toEqual({ width: newWidth, height: newHeight })
})

const size = fc.record({ width: fc.integer({ min: 1, max: 12000 }), height: fc.integer({ min: 1, max: 12000 }) })

test('a reduced photo always fits, is never enlarged and is not deformed', () => fc.assert(
  fc.property(size, fc.integer({ min: 100, max: 3000 }), (photo, side) => {
    const reduced = reduceSize(photo, side)

    expect(Math.max(reduced.width, reduced.height)).toBeLessThanOrEqual(side)
    expect(Math.min(reduced.width, reduced.height)).toBeGreaterThanOrEqual(1)
    const scale = Math.min(1, side / Math.max(photo.width, photo.height))
    // Rounding to whole pixels moves each side less than one pixel.
    expect(Math.abs(reduced.width - photo.width * scale)).toBeLessThan(1)
    expect(Math.abs(reduced.height - photo.height * scale)).toBeLessThan(1)
  }),
))

test.each([
  ['a landscape photo', { width: 400, height: 300 }, { x: 50, y: 0, side: 300 }],
  ['a portrait photo', { width: 300, height: 500 }, { x: 0, y: 100, side: 300 }],
  ['a square photo', { width: 300, height: 300 }, { x: 0, y: 0, side: 300 }],
])('takes the centre of %s', (_case, photo, square) => {
  expect(centerSquare(photo)).toEqual(square)
})

test('recognises a JPEG file by how it starts', () => {
  expect(isJpeg(sampleJpeg())).toBe(true)
  expect(isJpeg(new Uint8Array())).toBe(false)
  for (const wrong of [0, 1, 2]) {
    const bytes = sampleJpeg(1, 2)
    bytes[wrong] = 0
    expect(isJpeg(bytes)).toBe(false)
  }
})

test('adds photos at the end, and none over the maximum', () => {
  const [first, second, third] = [samplePhoto('1'), samplePhoto('2'), samplePhoto('3')]
  const one = addPhoto({ ids: [], added: [] }, first)
  const two = addPhoto(one, second)

  expect(one).toEqual({ ids: ['1'], added: [first] })
  expect(two).toEqual({ ids: ['1', '2'], added: [first, second] })
  expect(addPhoto(two, third)).toEqual(two)
  // A trip only has its cover.
  expect(addPhoto(one, second, MAX_TRIP_PHOTOS)).toEqual(one)
})

test('removes a photo, whether it is saved or not', () => {
  const added = samplePhoto('new')
  const change = { ids: ['saved', 'new'], added: [added] }

  expect(removePhoto(change, 'saved')).toEqual({ ids: ['new'], added: [added] })
  expect(removePhoto(change, 'new')).toEqual({ ids: ['saved'], added: [] })
})

test('puts a photo first', () => {
  const change = { ids: ['1', '2'], added: [samplePhoto('2')] }

  expect(makeMainPhoto(change, '2')).toEqual({ ids: ['2', '1'], added: change.added })
  expect(makeMainPhoto(change, '1')).toEqual(change)
})

test('whatever is done, there are never too many photos, repeated ones or added ones without use', () => fc.assert(
  fc.property(fc.array(fc.tuple(fc.constantFrom('add', 'remove', 'main'), fc.nat({ max: 1 }))), (steps) => {
    let change: PhotoChange = { ids: ['saved'], added: [] }
    for (const [action, position] of steps) {
      const id = change.ids.at(position)
      if (action === 'add') change = addPhoto(change, samplePhoto())
      else if (id) change = action === 'remove' ? removePhoto(change, id) : makeMainPhoto(change, id)

      expect(change.ids.length).toBeLessThanOrEqual(MAX_PHOTOS)
      expect(new Set(change.ids).size).toBe(change.ids.length)
      expect(change.added.every((photo) => change.ids.includes(photo.id))).toBe(true)
    }
  }),
))

test('gathers the photos of everything, in order', () => {
  expect(photoIds([{ id: 'a', photos: ['1', '2'] }, { id: 'b' }, { id: 'c', photos: ['3'] }])).toEqual(['1', '2', '3'])
})

test('removes the photos without changing what it receives', () => {
  const owners = [{ id: 'a', name: 'Uno', photos: ['1'] }, { id: 'b', name: 'Dos' }]

  expect(withoutPhotos(owners)).toStrictEqual([{ id: 'a', name: 'Uno' }, { id: 'b', name: 'Dos' }])
  expect(owners[0].photos).toEqual(['1'])
})

test('gives each element the photos of the same one in the other list, and only those', () => {
  const owners = [{ id: 'a', name: 'Uno', photos: ['old'] }, { id: 'b', name: 'Dos' }, { id: 'c', name: 'Tres', photos: ['x'] }]
  const others = [{ id: 'a', name: 'Otro', photos: ['1', '2'] }, { id: 'b', name: 'Otro' }, { id: 'd', name: 'Otro', photos: ['4'] }]

  expect(withPhotosOf(owners, others)).toStrictEqual([
    { id: 'a', name: 'Uno', photos: ['1', '2'] }, { id: 'b', name: 'Dos' }, { id: 'c', name: 'Tres' },
  ])
})
