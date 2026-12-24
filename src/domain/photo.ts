/** Bytes of a file. */
export type Bytes = Uint8Array<ArrayBuffer>

/** Photo of a place, an idea or a trip, already reduced. It never changes: another photo has another id. */
export interface Photo {
  id: string
  /** JPEG file. */
  image: Bytes
  /** JPEG file with the square centre, for the lists. */
  thumbnail: Bytes
}

/** Photos that a place or an idea ends up with, the main one first. */
export interface PhotoChange {
  ids: string[]
  /** The ones that are not saved yet. Those missing in `ids` are ignored. */
  added: Photo[]
}

/** Anything that can have photos. */
interface WithPhotos {
  id: string
  photos?: string[]
}

/** Width and height in pixels. */
export interface Size {
  width: number
  height: number
}

/** Photos that a place or an idea can have. */
export const MAX_PHOTOS = 2
/** Photos that a trip can have: its cover. */
export const MAX_TRIP_PHOTOS = 1
/** Pixels of the longest side of a saved photo. */
export const PHOTO_SIDE = 1600
/** Pixels of each side of a thumbnail: more than three times its size in the lists. */
export const THUMBNAIL_SIDE = 168

/** Returns the size of a photo whose longest side is at most `side`. A smaller one is not enlarged. */
export function reduceSize({ width, height }: Size, side: number): Size {
  const scale = Math.min(1, side / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Returns the largest centred square of a photo. */
export function centerSquare({ width, height }: Size): { x: number; y: number; side: number } {
  const side = Math.min(width, height)
  return { x: (width - side) / 2, y: (height - side) / 2, side }
}

/** Says whether the bytes start as a JPEG file does. */
export function isJpeg(bytes: Bytes): boolean {
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
}

/** Adds a photo at the end. There are never more than the allowed ones. */
export function addPhoto({ ids, added }: PhotoChange, photo: Photo, max = MAX_PHOTOS): PhotoChange {
  return ids.length < max ? { ids: [...ids, photo.id], added: [...added, photo] } : { ids, added }
}

/** Removes a photo. */
export function removePhoto({ ids, added }: PhotoChange, id: string): PhotoChange {
  return { ids: ids.filter((other) => other !== id), added: added.filter((photo) => photo.id !== id) }
}

/** Puts a photo first. */
export function makeMainPhoto({ ids, added }: PhotoChange, id: string): PhotoChange {
  return { ids: [id, ...ids.filter((other) => other !== id)], added }
}

/** Returns the ids of all the photos of these places or ideas. */
export function photoIds(owners: WithPhotos[]): string[] {
  return owners.flatMap(({ photos }) => photos ?? [])
}

/** Returns the elements without their photos. */
export function withoutPhotos<T extends WithPhotos>(owners: T[]): T[] {
  return owners.map((owner) => {
    const copy = { ...owner }
    delete copy.photos
    return copy
  })
}

/** Returns the elements with the photos that the same ones have in the other list. */
export function withPhotosOf<T extends WithPhotos>(owners: T[], others: T[]): T[] {
  const photos = new Map(others.map((other) => [other.id, other.photos]))
  return withoutPhotos(owners).map((owner) => {
    const kept = photos.get(owner.id)
    return kept ? { ...owner, photos: kept } : owner
  })
}
