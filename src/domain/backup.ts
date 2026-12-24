import { OTHER_CATEGORY_ID, type Category } from './category'
import type { Idea } from './idea'
import type { Library } from './library'
import type { Coordinates, Place, PlaceDates } from './place'

/**
 * Format of the file. A change adds 1, converts the old copies in `parseBackup` and keeps a sample of
 * the previous one in `tests/fixtures`.
 */
const FORMAT = 2

/** Copy of everything saved. */
export interface Backup extends Library {
  /** Milliseconds since 1970. */
  createdAt: number
}

/** `invalid`: it is not a copy, or it is damaged. `newer`: made by a later version of the app. */
export type BackupProblem = 'invalid' | 'newer'

/** Writes the contents of the backup file. */
export function createBackup({ places, ideas, categories }: Library, createdAt: number): string {
  return JSON.stringify({ app: 'rincones', format: FORMAT, createdAt, places, ideas, categories })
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
})

const isCategory = hasFields<Category>({ id: isFilled, name: isFilled, icon: isFilled, order: Number.isFinite })

const hasUniqueIds = (rows: { id: string }[]) => new Set(rows.map(({ id }) => id)).size === rows.length

/** Format 1 had no ideas. */
const convertOld = (file: object) =>
  'format' in file && file.format === 1 && !('ideas' in file) ? { ...file, format: 2, ideas: [] } : file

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

  const isBackup = hasFields<Backup & { app: string; format: number }>({
    app: isFilled,
    format: isOneOf(FORMAT),
    createdAt: isTime,
    places: isListOf(isPlace),
    ideas: isListOf(isIdea),
    categories: isListOf(isCategory),
  })
  const current = convertOld(file)
  if (!isBackup(current)) return { problem: 'invalid' }

  const { createdAt, places, ideas, categories } = current as Backup
  const isComplete = hasUniqueIds(places) && hasUniqueIds(ideas) && hasUniqueIds(categories)
    && categories.some(({ id }) => id === OTHER_CATEGORY_ID)
  return isComplete ? { backup: { createdAt, places, ideas, categories } } : { problem: 'invalid' }
}
