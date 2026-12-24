import type { Rating } from './place'
import { withoutEmpty } from './placeForm'
import { isSameCity, type City, type TripData } from './trip'
import { isTripDate, type TripDates } from './tripDates'

/** How precisely the user remembers when a trip was. */
export type DateKind = 'days' | 'month' | 'year' | 'unknown'

/** Contents of the add and edit screen, as the user writes them. */
export interface TripForm {
  cities: City[]
  /** Codes of the countries without any city. */
  countries: string[]
  dateKind: DateKind
  /** Days as `YYYY-MM-DD`. */
  start: string
  end: string
  /** `YYYY-MM`. */
  month: string
  year: string
  name: string
  rating?: Rating
  notes: string
}

/** Message for each field that cannot be saved. */
export type TripFormErrors = Partial<Record<'start' | 'end' | 'month' | 'year', string>>

export type TripFormResult = { data: TripData } | { errors: TripFormErrors }

/** Form of a new trip. */
export const EMPTY_TRIP_FORM: TripForm = {
  cities: [], countries: [], dateKind: 'days', start: '', end: '', month: '', year: '', name: '', notes: '',
}

const FUTURE = 'Solo se guardan viajes ya hechos: esta fecha no ha llegado.'

/** Fills the form with a saved trip. */
export function toTripForm({ cities, countries, dates, name = '', rating, notes = '' }: TripData): TripForm {
  const form = {
    ...EMPTY_TRIP_FORM,
    cities,
    countries: countries.filter((code) => !cities.some(({ country }) => country === code)),
    name,
    rating,
    notes,
  }
  if (!dates) return { ...form, dateKind: 'unknown' }
  const { start, end } = dates
  if (start.length === 4) return { ...form, dateKind: 'year', year: start }
  if (start.length === 7) return { ...form, dateKind: 'month', month: start }
  return { ...form, start, end }
}

/** Adds a city, whose country does not need to be apart any more. A repeated one changes nothing. */
export function addCity(form: TripForm, city: City): TripForm {
  if (form.cities.some((other) => isSameCity(other, city))) return form
  return { ...form, cities: [...form.cities, city], countries: form.countries.filter((code) => code !== city.country) }
}

/** Adds a country, unless it is already there or has a city. */
export function addCountry(form: TripForm, code: string): TripForm {
  if (form.countries.includes(code) || form.cities.some(({ country }) => country === code)) return form
  return { ...form, countries: [...form.countries, code] }
}

/** Reads when it was, or explains what is wrong. `today` is `YYYY-MM-DD`. */
function parseDates(form: TripForm, today: string): { dates?: TripDates } | { errors: TripFormErrors } {
  const { dateKind, start, end } = form
  const [month, year] = [form.month.trim(), form.year.trim()]
  // Also with a month or a year: the beginning of a date goes before it.
  const isFuture = (date: string) => date > today

  if (dateKind === 'days') {
    const errors: TripFormErrors = {
      ...(!isTripDate(start) ? { start: 'Elige el día de ida.' } : isFuture(start) && { start: FUTURE }),
      ...(!isTripDate(end)
        ? { end: 'Elige el día de vuelta.' }
        : end < start ? { end: 'La vuelta no puede ser anterior a la ida.' } : isFuture(end) && { end: FUTURE }),
    }
    return Object.keys(errors).length > 0 ? { errors } : { dates: { start, end } }
  }
  if (dateKind === 'month') {
    if (!/^\d{4}-/.test(month) || !isTripDate(month)) return { errors: { month: 'Elige el mes. Ejemplo: 2025-10' } }
    return isFuture(month) ? { errors: { month: FUTURE } } : { dates: { start: month, end: month } }
  }
  if (dateKind === 'year') {
    if (!/^(19|20)\d\d$/.test(year)) return { errors: { year: 'Escribe las cuatro cifras del año. Ejemplo: 2019' } }
    return isFuture(year) ? { errors: { year: FUTURE } } : { dates: { start: year, end: year } }
  }
  return {}
}

/** Turns the form into a trip, or explains which fields are wrong. `today` is `YYYY-MM-DD`. */
export function parseTripForm(form: TripForm, today: string): TripFormResult {
  const result = parseDates(form, today)
  if ('errors' in result) return result
  return {
    data: withoutEmpty<TripData>({
      countries: [...new Set([...form.cities.map(({ country }) => country), ...form.countries])],
      cities: form.cities,
      name: form.name.trim(),
      dates: result.dates,
      rating: form.rating,
      notes: form.notes.trim(),
    }),
  }
}
