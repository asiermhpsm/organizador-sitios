import { OTHER_CATEGORY_ID } from './category'
import { parseCoordinates } from './coordinates'
import type { Written } from './draft'
import { cleanLocation } from './locationText'
import {
  locationsOf, toLocationFields, type PlaceData, type PlaceDates, type PlaceLocation, type Price, type Rating,
  type RouteDifficulty, type Setting,
} from './place'

/** Contents of the add and edit screen, as the user writes them. */
export interface PlaceForm {
  name: string
  locations: PlaceLocation[]
  categoryId?: string
  visited: boolean
  price?: Price
  rating?: Rating
  setting?: Setting
  needsBooking?: boolean
  cuisine: string
  routeKm: string
  routeDifficulty?: RouteDifficulty
  tags: string[]
  website: string
  start: string
  end: string
  yearly: boolean
  notes: string
}

/** Message for each field that cannot be saved. */
export type PlaceFormErrors = Partial<
  Record<'name' | 'routeKm' | 'website' | 'dates', string>
>

export type PlaceFormResult = { data: PlaceData } | { errors: PlaceFormErrors }

export const WRONG_WEBSITE = 'Esta dirección web no es válida.'

/** Form of a new place. */
export const EMPTY_FORM: PlaceForm = {
  name: '',
  locations: [],
  visited: false,
  cuisine: '',
  routeKm: '',
  tags: [],
  website: '',
  start: '',
  end: '',
  yearly: false,
  notes: '',
}

/** Fills the form with a saved place. */
export function toForm(place: PlaceData): PlaceForm {
  return {
    name: place.name,
    categoryId: place.categoryId,
    locations: locationsOf(place),
    visited: place.visited,
    price: place.price,
    rating: place.rating,
    setting: place.setting,
    needsBooking: place.needsBooking,
    cuisine: place.cuisine ?? '',
    routeKm: place.routeKm === undefined ? '' : String(place.routeKm).replace('.', ','),
    routeDifficulty: place.routeDifficulty,
    tags: place.tags,
    website: place.website ?? '',
    start: place.dates?.start ?? '',
    end: place.dates?.end ?? '',
    yearly: place.dates?.yearly ?? false,
    notes: place.notes ?? '',
  }
}

/** The locations in the form until December 2026: the one being written was apart from the others. */
interface OldLocations {
  coordinates: string
  label: string
  closed: PlaceLocation[]
  openAt?: number
}

/** Reads what was left in a draft of a place, which can be from when its locations were written in another way. */
export function upgradePlaceForm(written: Written): Written {
  if (!('closed' in written.form)) return written
  const { coordinates, label, closed, openAt = 0, ...form } = written.form as OldLocations
  const open = parseCoordinates(coordinates)
  return {
    ...written,
    form: { ...form, locations: open ? closed.toSpliced(openAt, 0, cleanLocation({ ...open, label })) : closed },
  }
}

/** Reads "9", "9,5" or "9.5 km". Zero is read too, and is not a valid distance. */
function parseKm(text: string): number | undefined {
  const match = /^(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:km)?$/i.exec(text)
  return match ? Number(match[1].replace(',', '.')) : undefined
}

/** Completes the address with https. Only web addresses are valid. */
export function parseWebsite(text: string): string | undefined {
  const address = /^https?:\/\//i.test(text) ? text : `https://${text}`
  if (!URL.canParse(address)) return undefined
  const url = new URL(address)
  return url.hostname.includes('.') ? url.href : undefined
}

function parseDates({ start, end, yearly }: PlaceForm): { dates?: PlaceDates; error?: string } {
  if (!start && !end) return {}
  // Computers let the user write longer years, which are not valid dates.
  if (start.length > 10 || end.length > 10) return { error: 'Escribe el año con cuatro cifras.' }
  if (yearly && !(start && end)) return { error: 'Para repetirlas cada año, pon las dos fechas.' }
  if (!yearly && start && end && start > end) return { error: 'La fecha final es anterior a la inicial.' }
  return { dates: { ...(start && { start }), ...(end && { end }), yearly } }
}

/** Removes the fields without data, so that "no data" is always an absent field. */
export function withoutEmpty<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, field]) => field !== undefined && field !== ''),
  ) as T
}

/** Says whether something would be lost with the form, besides its name and, if asked, its locations. */
export function hasMoreThanName(form: PlaceForm, { locations }: { locations: boolean }): boolean {
  const rest = { ...form, name: '', ...(!locations && { locations: [] }) }
  return JSON.stringify(withoutEmpty(rest)) !== JSON.stringify(withoutEmpty(EMPTY_FORM))
}

/** Turns the form into a place, or explains which fields are wrong. */
export function parseForm(form: PlaceForm): PlaceFormResult {
  const name = form.name.trim()
  const km = form.routeKm.trim()
  const web = form.website.trim()

  const routeKm = parseKm(km)
  const website = parseWebsite(web)
  const { dates, error } = parseDates(form)

  const errors: PlaceFormErrors = {
    ...(!name && { name: 'Escribe un nombre.' }),
    ...(km && !routeKm && { routeKm: 'Escribe solo los kilómetros. Ejemplo: 9,5' }),
    ...(web && !website && { website: WRONG_WEBSITE }),
    ...(error && { dates: error }),
  }
  if (Object.keys(errors).length > 0) return { errors }

  return {
    data: withoutEmpty<PlaceData>({
      name,
      categoryId: form.categoryId ?? OTHER_CATEGORY_ID,
      tags: form.tags,
      visited: form.visited,
      ...toLocationFields(form.locations.map(cleanLocation)),
      price: form.price,
      rating: form.rating,
      setting: form.setting,
      needsBooking: form.needsBooking,
      cuisine: form.cuisine.trim(),
      routeKm,
      routeDifficulty: form.routeDifficulty,
      dates,
      website: web ? website : undefined,
      notes: form.notes.trim(),
    }),
  }
}
