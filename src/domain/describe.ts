import type { IdeaData } from './idea'
import type { PlaceData, PlaceDates, Price, RouteDifficulty, Setting } from './place'

/** Names shown for each option. */
export const PRICE_LABELS: Record<Price, string> = { 1: '€', 2: '€€', 3: '€€€', 4: '€€€€' }
export const SETTING_LABELS: Record<Setting, string> = { indoor: 'Interior', outdoor: 'Exterior' }
export const DIFFICULTY_LABELS: Record<RouteDifficulty, string> = {
  easy: 'Fácil',
  moderate: 'Moderada',
  hard: 'Difícil',
}

/** Writes a number of places, for example "1 sitio". */
export function countPlaces(count: number): string {
  return `${String(count)} ${count === 1 ? 'sitio' : 'sitios'}`
}

/** Writes a number of ideas, for example "1 idea". */
export function countIdeas(count: number): string {
  return `${String(count)} ${count === 1 ? 'idea' : 'ideas'}`
}

/** Writes a number of photos, for example "1 foto". */
export function countPhotos(count: number): string {
  return `${String(count)} ${count === 1 ? 'foto' : 'fotos'}`
}

/** Writes a list, for example "a, b y c". */
export function joinWords(words: string[]): string {
  return new Intl.ListFormat('es').format(words)
}

/** Writes how many places, ideas and photos there are, without what there is none of. */
export function countSpots(places: number, ideas: number, photos = 0): string {
  return joinWords([
    ...(places > 0 || ideas === 0 ? [countPlaces(places)] : []),
    ...(ideas > 0 ? [countIdeas(ideas)] : []),
    ...(photos > 0 ? [countPhotos(photos)] : []),
  ])
}

/** Writes a price, for example "25 €" or "24,50 €". */
export function formatEuros(price: number): string {
  const decimals = Number.isInteger(price) ? 0 : 2
  return `${price.toLocaleString('es', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} €`
}

/** Writes who an idea is for, for example "Para Ana, Luis". It is empty when it is not known. */
export function describeRecipients({ recipients }: IdeaData): string {
  return recipients.length > 0 ? `Para ${recipients.join(', ')}` : ''
}

/** Writes a period, for example "Del 1 de diciembre al 6 de enero, cada año". */
export function describeDates({ start, end, yearly }: PlaceDates): string {
  const format = new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'long',
    year: yearly ? undefined : 'numeric',
    timeZone: 'UTC',
  })
  const from = start && format.format(new Date(start))
  const to = end && format.format(new Date(end))
  const period = from && to ? `Del ${from} al ${to}` : from ? `Desde el ${from}` : `Hasta el ${String(to)}`
  return yearly ? `${period}, cada año` : period
}

interface Detail {
  label: string
  value: string
}

/** Returns the filled optional details of a place, ready to show. */
export function describeDetails(place: PlaceData): Detail[] {
  const { price, cuisine, routeKm, routeDifficulty, setting, needsBooking, dates, tags } = place
  return [
    { label: 'Precio', value: price && PRICE_LABELS[price] },
    { label: 'Cocina', value: cuisine },
    { label: 'Distancia de la ruta', value: routeKm && `${String(routeKm).replace('.', ',')} km` },
    { label: 'Dificultad', value: routeDifficulty && DIFFICULTY_LABELS[routeDifficulty] },
    { label: 'Ambiente', value: setting && SETTING_LABELS[setting] },
    { label: 'Hay que reservar', value: needsBooking === undefined ? undefined : needsBooking ? 'Sí' : 'No' },
    { label: 'Fechas', value: dates && describeDates(dates) },
    { label: 'Etiquetas', value: tags.join(', ') },
  ].filter((detail): detail is Detail => Boolean(detail.value))
}

/** Returns the filled details of an idea, ready to show. */
export function describeIdeaDetails({ recipients, occasions, price, shop }: IdeaData): Detail[] {
  return [
    { label: 'Para quién', value: recipients.join(', ') },
    { label: 'Ocasión', value: occasions.join(', ') },
    { label: 'Precio', value: price === undefined ? '' : formatEuros(price) },
    { label: 'Tienda', value: shop ?? '' },
  ].filter(({ value }) => value)
}
