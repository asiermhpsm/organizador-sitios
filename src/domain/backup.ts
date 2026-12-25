import { formatCoordinates } from './coordinates'
import { OTHER_CATEGORY_ID, type Category } from './category'
import { findCountry } from './countries'
import type { Idea } from './idea'
import { withHome, type Library } from './library'
import { isJpeg, MAX_PHOTOS, photoIds, withoutPhotos, type Bytes, type Photo } from './photo'
import { locationsOf, type Coordinates, type Place, type PlaceDates, type PlaceLocation } from './place'
import type { City, Mark, Trip } from './trip'
import { areTripDates, type TripDates } from './tripDates'

/**
 * Format of the file. A change adds 1, converts the old copies in `parseBackup` and keeps a sample of
 * the previous one in `tests/fixtures`.
 */
const FORMAT = 6

/** Copy of everything saved. */
export interface Backup extends Library {
  /** Milliseconds since 1970. */
  createdAt: number
  /** Photos of its places, ideas and trips. Absent if the copy was made without photos. */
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
 * @param photos All the photos of the places, the ideas and the trips. Without them, the copy says nothing about photos.
 */
export function createBackup(library: Library, createdAt: number, photos?: Photo[]): string {
  const { places, ideas, categories, trips, marks, home } = library
  return JSON.stringify({
    app: 'rincones',
    format: FORMAT,
    createdAt,
    places: photos ? places : withoutPhotos(places),
    ideas: photos ? ideas : withoutPhotos(ideas),
    categories,
    trips: photos ? trips : withoutPhotos(trips),
    marks,
    home,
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

const isPlaceLocation = hasFields<PlaceLocation>({
  lat: isBetween(-90, 90), lng: isBetween(-180, 180), label: optional(isFilled),
})

const isPlace: Check = (value) => hasFields<Place>({
  id: isFilled,
  name: isFilled,
  categoryId: isFilled,
  tags: isListOf(isFilled),
  visited: isFlag,
  createdAt: isTime,
  updatedAt: isTime,
  location: optional(isPlaceLocation),
  moreLocations: optional(isListOf(isPlaceLocation)),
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
})(value) && hasGoodLocations(value as Place)

/** The others are never empty, or without the first one, or repeated. */
function hasGoodLocations(place: Place): boolean {
  const { location, moreLocations } = place
  if (!moreLocations) return true
  const written = locationsOf(place).map(formatCoordinates)
  return location !== undefined && moreLocations.length > 0 && new Set(written).size === written.length
}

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

const isCountry: Check = (value) => typeof value === 'string' && findCountry(value) !== undefined

const isCity = hasFields<City>({
  name: isFilled,
  kind: optional(isOneOf('place')),
  country: isCountry,
  location: isLocation,
  province: optional(isFilled),
})

const isTrip: Check = (value) => hasFields<Trip>({
  id: isFilled,
  countries: isListOf(isCountry),
  cities: isListOf(isCity),
  createdAt: isTime,
  updatedAt: isTime,
  name: optional(isFilled),
  dates: optional((dates) => hasFields<TripDates>({ start: isFilled, end: isFilled })(dates)
    && areTripDates(dates as TripDates)),
  placeIds: optional(isListOf(isFilled)),
  photos: optional(isPhotoList),
  rating: optional(isOneOf(1, 2, 3, 4, 5)),
  notes: optional(isFilled),
})(value) && hasItsCountries(value as Trip)

/** A trip has at least one country, once each, and those of its cities are among them. */
const hasItsCountries = ({ countries, cities }: Trip) => countries.length > 0
  && new Set(countries).size === countries.length
  && cities.every(({ country }) => countries.includes(country))

const isMark = hasFields<Mark>({ id: isFilled, state: isOneOf('visited', 'wanted'), updatedAt: isTime })

const isPhoto = hasFields<PhotoText>({ id: isFilled, image: isFilled, thumbnail: isFilled })

const isCategory = hasFields<Category>({ id: isFilled, name: isFilled, icon: isFilled, order: Number.isFinite })

const hasUniqueIds = (rows: { id: string }[]) => new Set(rows.map(({ id }) => id)).size === rows.length

/** What did not exist yet in each old format. */
const MISSING: Partial<Record<number, string[]>> = {
  1: ['ideas', 'photos', 'trips', 'marks', 'home'],
  2: ['photos', 'trips', 'marks', 'home'],
  3: ['trips', 'marks', 'home'],
  4: [],
  5: [],
}

/** Turns an old copy into one without what did not exist. Without photos, it is as a copy made without them. */
function convertOld(file: object): object {
  const missing = 'format' in file && typeof file.format === 'number' ? MISSING[file.format] : undefined
  if (!missing || missing.some((name) => name in file)) return file
  return {
    ...file,
    format: FORMAT,
    ...(missing.includes('ideas') && { ideas: [] }),
    ...(missing.includes('trips') && { trips: [], marks: [] }),
  }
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
    trips: isListOf(isTrip),
    marks: isListOf(isMark),
    home: optional(isCity),
    photos: optional(isListOf(isPhoto)),
  })
  const current = convertOld(file)
  if (!isBackup(current)) return { problem: 'invalid' }

  const { createdAt, places, ideas, categories, trips, marks, home, photos } = (
    current as Omit<Backup, 'photos'> & { photos?: PhotoText[] }
  )
  const isComplete = [places, ideas, categories, trips, marks].every(hasUniqueIds)
    && categories.some(({ id }) => id === OTHER_CATEGORY_ID)
    && haveSameIds((photos ?? []).map(({ id }) => id), photoIds([...places, ...ideas, ...trips]))
  if (!isComplete) return { problem: 'invalid' }
  const backup: Backup = { createdAt, places, ideas, categories, trips, marks, ...withHome(home) }
  if (!photos) return { backup }

  const read = parsePhotos(photos)
  return read ? { backup: { ...backup, photos: read } } : { problem: 'invalid' }
}
