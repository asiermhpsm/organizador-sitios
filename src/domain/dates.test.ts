import { expect, test } from 'vitest'
import { isAvailable, toDay } from './dates'

test('writes the local date, also just before and after midnight', () => {
  expect(toDay(new Date(2026, 0, 5, 0, 0, 0))).toBe('2026-01-05')
  expect(toDay(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31')
})

test('a place without dates is always available', () => {
  expect(isAvailable(undefined, '2026-12-22')).toBe(true)
})

const once = (start?: string, end?: string) => ({ start, end, yearly: false })
const yearly = (start: string, end: string) => ({ start, end, yearly: true })
const WINTER = yearly('2026-12-01', '2027-01-06')
const AUTUMN = yearly('2026-10-01', '2026-11-30')

test.each([
  ['before it starts', once('2026-12-01', '2027-01-06'), '2026-11-30', false],
  ['on the first day', once('2026-12-01', '2027-01-06'), '2026-12-01', true],
  ['on the last day', once('2026-12-01', '2027-01-06'), '2027-01-06', true],
  ['after it ends', once('2026-12-01', '2027-01-06'), '2027-01-07', false],
  ['the same days of another year', once('2026-12-01', '2027-01-06'), '2027-12-10', false],
  ['before a start without end', once('2026-12-01'), '2026-11-30', false],
  ['after a start without end', once('2026-12-01'), '2030-01-01', true],
  ['before an end without start', once(undefined, '2026-12-01'), '2020-01-01', true],
  ['after an end without start', once(undefined, '2026-12-01'), '2026-12-02', false],

  ['yearly, before it starts', AUTUMN, '2030-09-30', false],
  ['yearly, on the first day', AUTUMN, '2030-10-01', true],
  ['yearly, on the last day', AUTUMN, '2020-11-30', true],
  ['yearly, after it ends', AUTUMN, '2030-12-01', false],
  ['yearly across the end of the year, before', WINTER, '2030-11-30', false],
  ['yearly across the end of the year, on the first day', WINTER, '2030-12-01', true],
  ['yearly across the end of the year, on the last day', WINTER, '2030-01-06', true],
  ['yearly across the end of the year, after', WINTER, '2030-01-07', false],
  ['yearly with the dates of the same year swapped', yearly('2026-12-01', '2026-01-06'), '2030-12-15', true],
  ['yearly on a single day', yearly('2026-06-24', '2026-06-24'), '2030-06-24', true],
  ['yearly on a single day, the next one', yearly('2026-06-24', '2026-06-24'), '2030-06-25', false],
  ['yearly for a whole year', yearly('2026-06-24', '2027-06-24'), '2030-01-01', true],
  ['yearly for more than a year', yearly('2026-01-05', '2027-03-01'), '2030-08-01', true],
])('%s: %o on %s is %s', (_name, dates, day, expected) => {
  expect(isAvailable(dates, day)).toBe(expected)
})
