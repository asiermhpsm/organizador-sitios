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

/** Returns the filled optional details of a place, ready to show. */
export function describeDetails(place: PlaceData): { label: string; value: string }[] {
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
  ].filter((detail): detail is { label: string; value: string } => Boolean(detail.value))
}
