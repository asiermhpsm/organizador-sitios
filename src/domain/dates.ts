import type { PlaceDates } from './place'

/** Returns the date where the user is, as `YYYY-MM-DD`. */
export function toDay(date: Date): string {
  const twoDigits = (n: number) => String(n).padStart(2, '0')
  return `${String(date.getFullYear())}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
}

/** Tells whether a place can be visited on a day (`YYYY-MM-DD`). Without dates it always can. */
export function isAvailable(dates: PlaceDates | undefined, day: string): boolean {
  if (!dates) return true
  const { start = '', end = '9999', yearly } = dates
  if (!yearly) return start <= day && day <= end

  const nextStart = `${String(Number(start.slice(0, 4)) + 1)}${start.slice(4)}`
  if (end >= nextStart) return true
  const [from, to, today] = [start, end, day].map((date) => date.slice(5))
  // A period such as December to January crosses the end of the year.
  return from <= to ? from <= today && today <= to : today >= from || today <= to
}
