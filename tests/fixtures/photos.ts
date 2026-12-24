import * as fc from 'fast-check'
import type { Bytes, Photo } from '../../src/domain/photo'

let created = 0

/** Bytes that start as a JPEG file does. They are not a real image. */
export const sampleJpeg = (...content: number[]): Bytes => new Uint8Array([0xff, 0xd8, 0xff, ...content])

/** Invented photo, different from the others. */
export function samplePhoto(id?: string): Photo {
  created += 1
  return { id: id ?? `photo-${String(created)}`, image: sampleJpeg(created, 1, 2, 3), thumbnail: sampleJpeg(created) }
}

const jpeg = fc.uint8Array({ maxLength: 60 }).map((content) => sampleJpeg(...content))

/** The files of a photo, with any content. */
export const photoFilesArbitrary = fc.record({ image: jpeg, thumbnail: jpeg }, { noNullPrototype: true })
