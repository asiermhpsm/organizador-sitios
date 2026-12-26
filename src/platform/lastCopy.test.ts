import { afterEach, expect, test, vi } from 'vitest'
import { readLastCopy, saveLastCopy } from './lastCopy'

const KEY = 'rincones-last-copy'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

test('remembers only the last copy', () => {
  expect(readLastCopy()).toBeUndefined()

  saveLastCopy({ at: 1, withoutPhotos: false })
  saveLastCopy({ at: 2, withoutPhotos: true })
  expect(readLastCopy()).toEqual({ at: 2, withoutPhotos: true })

  saveLastCopy({ at: 3, withoutPhotos: false })
  expect(readLastCopy()).toEqual({ at: 3, withoutPhotos: false })
})

test.each(['no es JSON', '5', 'null', '{}', '{"at":"ayer"}'])('ignores something that is not a copy: %s', (saved) => {
  localStorage.setItem(KEY, saved)

  expect(readLastCopy()).toBeUndefined()
})

test('never fails, although the browser does not let use its memory', () => {
  const refuse = () => { throw new DOMException('Not allowed', 'SecurityError') }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)

  saveLastCopy({ at: 1, withoutPhotos: false })
  expect(readLastCopy()).toBeUndefined()
})
