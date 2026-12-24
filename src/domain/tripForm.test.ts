import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { FLORENCE, ROME, sampleTrip, TOKYO, tripDataArbitrary } from '../../tests/fixtures/trips'
import { addCity, addCountry, EMPTY_TRIP_FORM, parseTripForm, toTripForm, type TripForm } from './tripForm'

const TODAY = '2026-12-24'
const parse = (fields: Partial<TripForm>) => parseTripForm({ ...EMPTY_TRIP_FORM, countries: ['PT'], ...fields }, TODAY)
const FUTURE = 'Solo se guardan viajes ya hechos: esta fecha no ha llegado.'

test('reads a trip with everything', () => {
  expect(parse({
    cities: [TOKYO, ROME, FLORENCE], countries: ['FR'], start: '2025-10-05', end: '2025-10-10', name: '  Vuelta al mundo ',
    rating: 4, notes: ' Volver.\nEn primavera. ',
  })).toStrictEqual({
    data: {
      countries: ['JP', 'IT', 'FR'], cities: [TOKYO, ROME, FLORENCE], name: 'Vuelta al mundo',
      dates: { start: '2025-10-05', end: '2025-10-10' }, rating: 4, notes: 'Volver.\nEn primavera.',
    },
  })
})

test('a trip only needs a country', () => {
  expect(parse({ dateKind: 'unknown', start: '2025-10-05', name: ' ', notes: ' \n' })).toStrictEqual({ data: { countries: ['PT'], cities: [] } })
})

test.each<[Partial<TripForm>, string]>([
  [{ start: TODAY, end: TODAY }, TODAY], [{ dateKind: 'month', month: ' 2026-12 ' }, '2026-12'], [{ dateKind: 'year', year: ' 2026 ' }, '2026'],
  [{ dateKind: 'year', year: '1900' }, '1900'],
])('accepts %j, until today', (fields, date) => {
  expect(parse(fields)).toMatchObject({ data: { dates: { start: date, end: date } } })
})

test.each<[Partial<TripForm>, object]>([
  [{}, { start: 'Elige el día de ida.', end: 'Elige el día de vuelta.' }],
  [{ start: '2025-10-05' }, { end: 'Elige el día de vuelta.' }],
  [{ end: '2025-10-05' }, { start: 'Elige el día de ida.' }],
  [{ start: '2025-02-30', end: '2025-03-01' }, { start: 'Elige el día de ida.' }],
  [{ start: '2025-10-05', end: '2025-10-04' }, { end: 'La vuelta no puede ser anterior a la ida.' }],
  [{ start: '2026-12-24', end: '2026-12-25' }, { end: FUTURE }],
  [{ start: '2026-12-25', end: '2026-12-26' }, { start: FUTURE, end: FUTURE }],
  [{ dateKind: 'month' }, { month: 'Elige el mes. Ejemplo: 2025-10' }],
  [{ dateKind: 'month', month: '2025' }, { month: 'Elige el mes. Ejemplo: 2025-10' }],
  [{ dateKind: 'month', month: '2025-13' }, { month: 'Elige el mes. Ejemplo: 2025-10' }],
  [{ dateKind: 'month', month: '2027-01' }, { month: FUTURE }],
  [{ dateKind: 'year' }, { year: 'Escribe las cuatro cifras del año. Ejemplo: 2019' }],
  [{ dateKind: 'year', year: '19' }, { year: 'Escribe las cuatro cifras del año. Ejemplo: 2019' }],
  [{ dateKind: 'year', year: '1899' }, { year: 'Escribe las cuatro cifras del año. Ejemplo: 2019' }],
  [{ dateKind: 'year', year: '12019' }, { year: 'Escribe las cuatro cifras del año. Ejemplo: 2019' }],
  [{ dateKind: 'year', year: '20255' }, { year: 'Escribe las cuatro cifras del año. Ejemplo: 2019' }],
  [{ dateKind: 'year', year: '2027' }, { year: FUTURE }],
])('explains what is wrong with %j', (fields, errors) => {
  expect(parse(fields)).toEqual({ errors })
})

test('only looks at the chosen kind of date', () => {
  expect(parse({ dateKind: 'year', year: '2019', month: 'x', start: '2030-01-01' }))
    .toMatchObject({ data: { dates: { start: '2019', end: '2019' } } })
})

test('a city takes the place of its country, and is there once', () => {
  const form = addCity(addCountry(addCountry(EMPTY_TRIP_FORM, 'IT'), 'FR'), ROME)
  expect([form.cities, form.countries]).toEqual([[ROME], ['FR']])

  expect(addCity(form, { ...ROME })).toBe(form)
  expect(addCountry(form, 'IT')).toBe(form)
  expect(addCountry(form, 'FR')).toBe(form)
  expect(addCity(form, FLORENCE).cities).toEqual([ROME, FLORENCE])
})

test('a new form is empty', () => {
  expect(EMPTY_TRIP_FORM)
    .toEqual({ cities: [], countries: [], dateKind: 'days', start: '', end: '', month: '', year: '', name: '', notes: '' })
})

test('the form of a trip has apart only the countries without a city', () => {
  const { cities, countries } = toTripForm({ countries: ['IT', 'FR', 'JP'], cities: [ROME, TOKYO] })

  expect([cities, countries]).toEqual([[ROME, TOKYO], ['FR']])
})

test('the form says how precise the date is', () => {
  const kindOf = (start?: string) => {
    const { dateKind, start: first, end, month, year } = toTripForm(sampleTrip(start ? { dates: { start, end: start } } : {}))
    return [dateKind, first, end, month, year]
  }

  expect(kindOf('2025-10-05')).toEqual(['days', '2025-10-05', '2025-10-05', '', ''])
  expect(kindOf('2025-10')).toEqual(['month', '', '', '2025-10', ''])
  expect(kindOf('2025')).toEqual(['year', '', '', '', '2025'])
  expect(kindOf()).toEqual(['unknown', '', '', '', ''])
})

test('editing without changing anything leaves the trip as it was', () => fc.assert(
  fc.property(tripDataArbitrary, (data) => {
    // The form only writes one month or one year, and never repeats a city.
    const isOneMonthOrYear = !data.dates || data.dates.start.length === 10 || data.dates.start === data.dates.end
    fc.pre(isOneMonthOrYear)
    const result = parseTripForm(toTripForm(data), TODAY)

    expect(result).toStrictEqual({ data })
  }),
))
