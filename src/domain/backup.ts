import { OTHER_CATEGORY_ID, type Category } from './category'
import type { Idea } from './idea'
import type { Library } from './library'
import { isJpeg, MAX_PHOTOS, photoIds, withoutPhotos, type Bytes, type Photo } from './photo'
import type { Coordinates, Place, PlaceDates } from './place'

/**
 * Format of the file. A change adds 1, converts the old copies in `parseBackup` and keeps a sample of
 * the previous one in `tests/fixtures`.
 */
const FORMAT = 3

/** Copy of everything saved. */
export interface Backup extends Library {
  /** Milliseconds since 1970. */
  createdAt: number
  /** Photos of its places and ideas. Absent if the copy was made without photos. */
  photos?: Photo[]
}

/** A photo as it is written in the file, with its bytes in base64. */
type PhotoText = Record<keyof Photo, string>

/** `invalid`: it is not a copy, or it is damaged. `newer`: made by a later version of the app. */
export type BackupProblem = 'invalid' | 'newer'

/** Bytes turned into text at once: a function does not admit any number of arguments. */
const CHUNK = 0x8000

function toBase64(bytes: Bytes): string {
  let text = ''
  for (let start = 0; start < bytes.length; start += CHUNK) {
    text += String.fromCharCode(...bytes.subarray(start, start + CHUNK))
  }
  return btoa(text)
}

function fromBase64(text: string): Bytes {
  const content = atob(text)
  const bytes = new Uint8Array(content.length)
  for (let i = 0; i < content.length; i += 1) bytes[i] = content.charCodeAt(i)
  return bytes
}

/**
 * Writes the contents of the backup file.
 * @param photos All the photos of the places and the ideas. Without them, the copy says nothing about photos.
 */
export function createBackup({ places, ideas, categories }: Library, createdAt: number, photos?: Photo[]): string {
  return JSON.stringify({
    app: 'rincones',
    format: FORMAT,
    createdAt,
    places: photos ? places : withoutPhotos(places),
    ideas: photos ? ideas : withoutPhotos(ideas),
    categories,
    photos: photos?.map(({ id, image, thumbnail }) => (
      { id, image: toBase64(image), thumbnail: toBase64(thumbnail) }
    )),
  })
}

type Check = (value: unknown) => boolean

const isFilled: Check = (value) => typeof value === 'string' && value.trim() !== ''
const isFlag: Check = (value) => typeof value === 'boolean'
const isBetween = (min: number, max: number): Check => (value) =>
  typeof value === 'number' && value >= min && value <= max
/** The latest time that a date can hold. */
const isTime = isBetween(0, 8.64e15)
const isDay: Check = (value) => 
  typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value))
const isWebsite: Check = (value) => typeof value === 'string' && /^https?:\/\//i.test(value)
const isOneOf = (...options: unknown[]): Check => (value) => options.includes(value)
const optional = (check: Check): Check => (value) => value === undefined || check(value)
const isListOf = (check: Check): Check => (value) => Array.isArray(value) && value.every(check)

/** Checks every field, and that there are no others. */
const hasFields = <T>(checks: Record<keyof T, Check>): Check => (value) => {
  if (typeof value !== 'object' || value === null) return false
  const fields = value as Record<string, unknown>
  return Object.keys(fields).every((name) => Object.hasOwn(checks, name))
    && Object.entries<Check>(checks).every(([name, check]) => check(fields[name]))
}

const isPhotoList: Check = (value) => isListOf(isFilled)(value)
  && isBetween(1, MAX_PHOTOS)((value as string[]).length)

const isLocation = hasFields<Coordinates>({ lat: isBetween(-90, 90), lng: isBetween(-180, 180) })

const isPlace = hasFields<Place>({
  id: isFilled,
  name: isFilled,
  categoryId: isFilled,
  tags: isListOf(isFilled),
  visited: isFlag,
  createdAt: isTime,
  updatedAt: isTime,
  location: optional(isLocation),
  price: optional(isOneOf(1, 2, 3, 4)),
  rating: optional(isOneOf(1, 2, 3, 4, 5)),
  setting: optional(isOneOf('indoor', 'outdoor')),
  needsBooking: optional(isFlag),
  cuisine: optional(isFilled),
  routeKm: optional(isBetween(0, 9999.99)),
  routeDifficulty: optional(isOneOf('easy', 'moderate', 'hard')),
  dates: optional(hasFields<PlaceDates>({ start: optional(isDay), end: optional(isDay), yearly: isFlag })),
  website: optional(isWebsite),
  notes: optional(isFilled),
  photos: optional(isPhotoList),
})

const isIdea = hasFields<Idea>({
  id: isFilled,
  name: isFilled,
  recipients: isListOf(isFilled),
  occasions: isListOf(isFilled),
  bought: isFlag,
  createdAt: isTime,
  updatedAt: isTime,
  price: optional(isBetween(0, 999999.99)),
  website: optional(isWebsite),
  shop: optional(isFilled),
  location: optional(isLocation),
  notes: optional(isFilled),
  photos: optional(isPhotoList),
})

const isPhoto = hasFields<PhotoText>({ id: isFilled, image: isFilled, thumbnail: isFilled })

const isCategory = hasFields<Category>({ id: isFilled, name: isFilled, icon: isFilled, order: Number.isFinite })

const hasUniqueIds = (rows: { id: string }[]) => new Set(rows.map(({ id }) => id)).size === rows.length

/** Format 1 had no ideas, and format 2 had no photos: it is a copy made without them. */
function convertOld(file: object): object {
  if (!('format' in file) || 'photos' in file) return file
  if (file.format === 1 && !('ideas' in file)) return { ...file, format: FORMAT, ideas: [] }
  if (file.format === 2) return { ...file, format: FORMAT }
  return file
}

/** Reads the photos, or returns nothing if any of them is damaged. */
function parsePhotos(photos: PhotoText[]): Photo[] | undefined {
  try {
    const read = photos.map(({ id, image, thumbnail }) => (
      { id, image: fromBase64(image), thumbnail: fromBase64(thumbnail) }
    ))
    return read.every(({ image, thumbnail }) => isJpeg(image) && isJpeg(thumbnail)) ? read : undefined
  } catch {
    // Not base64.
    return undefined
  }
}

/** Says whether both lists have the same ids, once each. */
function haveSameIds(some: string[], others: string[]): boolean {
  const all = new Set([...some, ...others]).size
  return [some, others].every((ids) => ids.length === all && new Set(ids).size === all)
}

/** Reads a backup file and checks all of it, so that a damaged one is never restored in part. */
export function parseBackup(text: string): { backup: Backup } | { problem: BackupProblem } {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return { problem: 'invalid' }
  }
  if (typeof file !== 'object' || file === null || !('app' in file) || file.app !== 'rincones') {
    return { problem: 'invalid' }
  }
  if ('format' in file && typeof file.format === 'number' && file.format > FORMAT) return { problem: 'newer' }

  const isBackup = hasFields<Record<keyof Backup | 'app' | 'format', unknown>>({
    app: isFilled,
    format: isOneOf(FORMAT),
    createdAt: isTime,
    places: isListOf(isPlace),
    ideas: isListOf(isIdea),
    categories: isListOf(isCategory),
    photos: optional(isListOf(isPhoto)),
  })
  const current = convertOld(file)
  if (!isBackup(current)) return { problem: 'invalid' }

  const { createdAt, places, ideas, categories, photos } = current as Omit<Backup, 'photos'> & { photos?: PhotoText[] }
  const isComplete = hasUniqueIds(places) && hasUniqueIds(ideas) && hasUniqueIds(categories)
    && categories.some(({ id }) => id === OTHER_CATEGORY_ID)
    && haveSameIds((photos ?? []).map(({ id }) => id), photoIds([...places, ...ideas]))
  if (!isComplete) return { problem: 'invalid' }
  if (!photos) return { backup: { createdAt, places, ideas, categories } }

  const read = parsePhotos(photos)
  return read ? { backup: { createdAt, places, ideas, categories, photos: read } } : { problem: 'invalid' }
}
