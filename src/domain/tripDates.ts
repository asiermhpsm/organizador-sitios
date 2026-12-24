import { countDays } from './describe'

/** When a trip was. Both dates are equally precise: `2025`, `2025-10` or `2025-10-05`. */
export interface TripDates {
  start: string
  end: string
}

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre',
  'diciembre',
]
const DAY_MS = 86_400_000

/** Says whether a text is a year, a month or a day that exists. */
export function isTripDate(text: string): boolean {
  const match = /^(\d{4})(?:-(\d\d))?(?:-(\d\d))?$/.exec(text)
  if (!match) return false
  const [, year, month = '01', day = '01'] = match
  const date = new Date(`${year}-${month}-${day}T00:00:00Z`)
  // An impossible day, such as February 30, can become one of the next month.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(`${year}-${month}-${day}`)
}

/** Says whether both dates exist, are equally precise and are in order. */
export function areTripDates({ start, end }: TripDates): boolean {
  return isTripDate(start) && isTripDate(end) && start.length === end.length && start <= end
}

/** Returns the days of a trip, both the first and the last one included. Undefined if they are not known. */
export function tripDays({ start, end }: TripDates): number | undefined {
  return start.length === 10 ? Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS) + 1 : undefined
}

const read = (date: string) => {
  const [year, month, day] = date.split('-')
  return { year, month: month ? MONTHS[Number(month) - 1] : '', day: day ? String(Number(day)) : '' }
}

/** Writes a date as precisely as it is known: "2025", "octubre de 2025" or "5 de octubre de 2025". */
function describeDate(date: string): string {
  const { year, month, day } = read(date)
  return [day, month, year].filter(Boolean).join(' de ')
}

/** Writes the month of a date, or its year if the month is not known. */
export function describeMonth(date: string): string {
  return describeDate(date.slice(0, 7))
}

/** Writes when a trip was, for example "5 al 10 de octubre de 2025 · 6 días". */
export function describeTripDates(dates: TripDates): string {
  const { start, end } = dates
  const days = tripDays(dates)
  if (days === undefined || start === end) return [describeDate(start), days && countDays(days)].filter(Boolean).join(' · ')
  const [from, to] = [read(start), read(end)]
  const first = from.year !== to.year
    ? describeDate(start)
    : from.month === to.month ? from.day : `${from.day} de ${from.month}`
  return `${first} al ${describeDate(end)} · ${countDays(days)}`
}

/** Writes the same in short, without the year in which it started: "5 al 10 oct · 6 días". Empty if only the year is known. */
export function describeDatesInYear(dates: TripDates): string {
  const { start, end } = dates
  const days = tripDays(dates)
  if (days === undefined) return read(start).month
  const [from, to] = [read(start), read(end)]
  const short = (month: string) => (month === 'septiembre' ? 'sept' : month.slice(0, 3))
  const last = [to.day, short(to.month), from.year !== to.year && to.year].filter(Boolean).join(' ')
  const first = from.year === to.year && from.month === to.month ? from.day : `${from.day} ${short(from.month)}`
  return `${start === end ? last : `${first} al ${last}`} · ${countDays(days)}`
}
