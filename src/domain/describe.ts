import { formatCoordinates } from './coordinates'
import type { IdeaData } from './idea'
import {
  locationsOf, type PlaceData, type PlaceDates, type PlaceLocation, type Price, type RouteDifficulty, type Setting,
} from './place'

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

/** Writes a number of trips, for example "1 viaje". */
export function countTrips(count: number): string {
  return `${String(count)} ${count === 1 ? 'viaje' : 'viajes'}`
}

/** Writes a number of days, for example "1 día". */
export function countDays(count: number): string {
  return `${String(count)} ${count === 1 ? 'día' : 'días'}`
}

/** Writes a number of countries, for example "1 país". */
export function countCountries(count: number): string {
  return `${String(count)} ${count === 1 ? 'país' : 'países'}`
}

/** Writes a number of territories, for example "1 territorio". */
export function countTerritories(count: number): string {
  return `${String(count)} ${count === 1 ? 'territorio' : 'territorios'}`
}

/** Writes a number of provinces, for example "1 provincia". */
export function countProvinces(count: number): string {
  return `${String(count)} ${count === 1 ? 'provincia' : 'provincias'}`
}

/** Writes a number of continents, for example "1 continente". */
export function countContinents(count: number): string {
  return `${String(count)} ${count === 1 ? 'continente' : 'continentes'}`
}

/** Writes a number of cities, for example "1 ciudad". */
export function countCities(count: number): string {
  return `${String(count)} ${count === 1 ? 'ciudad' : 'ciudades'}`
}

/** Writes a number of locations, for example "3 ubicaciones". */
export function countLocations(count: number): string {
  return `${String(count)} ${count === 1 ? 'ubicación' : 'ubicaciones'}`
}

/** Writes which location it is: what the user calls it, or its coordinates. */
export function describeLocation(location: PlaceLocation): string {
  return location.label ?? formatCoordinates(location)
}

/** How each kind of thing is counted, in the order in which they are written. */
const COUNTERS = {
  places: countPlaces,
  ideas: countIdeas,
  trips: countTrips,
  marks: (count: number) => `${countCountries(count)} ${count === 1 ? 'marcado' : 'marcados'}`,
  provinces: (count: number) => `${countProvinces(count)} ${count === 1 ? 'marcada' : 'marcadas'}`,
  photos: countPhotos,
}

/** Writes a list, for example "a, b y c". */
export function joinWords(words: string[]): string {
  return new Intl.ListFormat('es').format(words)
}

/** How many things of each kind there are. */
export type Counts = Record<keyof typeof COUNTERS, number>

/** Writes how much there is of these kinds of things, for example "1 sitio y 0 ideas". */
export function countKinds(counts: Partial<Counts>, kinds: (keyof Counts)[]): string {
  return joinWords((Object.keys(COUNTERS) as (keyof Counts)[])
    .filter((kind) => kinds.includes(kind))
    .map((kind) => COUNTERS[kind](counts[kind] ?? 0)))
}

/** Returns the kinds of things that there are some of. */
export function kindsIn(counts: Partial<Counts>): (keyof Counts)[] {
  return (Object.keys(counts) as (keyof Counts)[]).filter((kind) => counts[kind])
}

/** Writes how much there is, without the kinds that there is nothing of: "0 sitios" if there is nothing at all. */
export function countAll(counts: Partial<Counts>): string {
  const kinds = kindsIn(counts)
  return countKinds(counts, kinds.length > 0 ? kinds : ['places'])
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

/** Returns the filled optional details of a place, ready to show. Several locations are shown apart. */
export function describeDetails(place: PlaceData): Detail[] {
  const { price, cuisine, routeKm, routeDifficulty, setting, needsBooking, dates, tags } = place
  const locations = locationsOf(place)
  return [
    { label: 'Zona o dirección', value: locations.length === 1 ? locations[0].label : undefined },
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
