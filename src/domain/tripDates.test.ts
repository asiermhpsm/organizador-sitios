import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { areTripDates, describeDatesInYear, describeMonth, describeTripDates, isTripDate, tripDays } from './tripDates'

test.each(['2025', '2025-10', '2025-10-05', '2024-02-29', '1999-12-31'])('%s is a date', (text) => {
  expect(isTripDate(text)).toBe(true)
})

test.each([
  '', '25', '20255', '2025-', '2025-1', '2025-13', '2025-00', '2025-02-29', '2025-02-30', '2025-10-32', '2025-10-00', '2025-10-5',
  '2025-10-05T10:00', ' 2025', '2025/10',
])('"%s" is not a date', (text) => { expect(isTripDate(text)).toBe(false) })

test.each([
  ['2025', '2025', true], ['2025-10', '2025-12', true], ['2025-10-05', '2025-10-05', true], ['2025-10-05', '2025-10-04', false],
  ['2025', '2025-10', false], ['2025-10', '2025', false], ['x', '2025', false], ['2025', 'x', false], ['2026', '2025', false],
])('from %s to %s is valid: %s', (start, end, expected) => {
  expect(areTripDates({ start, end })).toBe(expected)
})

test.each([
  ['2025-10-05', '2025-10-05', 1], ['2025-10-05', '2025-10-10', 6], ['2024-02-28', '2024-03-01', 3],
  // The clocks change in between.
  ['2025-03-29', '2025-03-31', 3], ['2025-12-28', '2026-01-03', 7], ['2025-10', '2025-10', undefined], ['2025', '2025', undefined],
])('counts the first and the last day from %s to %s: %s', (start, end, expected) => {
  expect(tripDays({ start, end })).toBe(expected)
})

test('there is always a day at least', () => fc.assert(
  fc.property(fc.nat(20_000), fc.nat(400), (first, more) => {
    const day = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10)

    expect(tripDays({ start: day(first), end: day(first + more) })).toBe(more + 1)
  }),
))

test.each([
  ['2018', '2018', '2018', ''],
  ['2018-12', '2018-12', 'diciembre de 2018', 'diciembre'],
  ['2025-10-05', '2025-10-05', '5 de octubre de 2025 · 1 día', '5 oct · 1 día'],
  ['2025-10-05', '2025-10-10', '5 al 10 de octubre de 2025 · 6 días', '5 al 10 oct · 6 días'],
  ['2023-09-28', '2023-10-02', '28 de septiembre al 2 de octubre de 2023 · 5 días', '28 sept al 2 oct · 5 días'],
  ['2025-12-28', '2026-01-03', '28 de diciembre de 2025 al 3 de enero de 2026 · 7 días', '28 dic al 3 ene 2026 · 7 días'],
  // The same month of two years.
  ['2024-05-01', '2025-05-02', '1 de mayo de 2024 al 2 de mayo de 2025 · 367 días', '1 may al 2 may 2025 · 367 días'],
])('writes from %s to %s', (start, end, long, short) => {
  expect(describeTripDates({ start, end })).toBe(long)
  expect(describeDatesInYear({ start, end })).toBe(short)
})

test('writes every month', () => {
  const months = Array.from({ length: 12 }, (_, i) => describeMonth(`2018-${String(i + 1).padStart(2, '0')}`))

  expect(months).toEqual([
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ].map((month) => `${month} de 2018`))
})

test.each([['2018', '2018'], ['2018-03', 'marzo de 2018'], ['2018-03-09', 'marzo de 2018']])('writes the month of %s', (date, expected) => {
  expect(describeMonth(date)).toBe(expected)
})
