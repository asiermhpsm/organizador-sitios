import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { FULL_PLACE, placeDataArbitrary } from '../../tests/fixtures/places'
import { EMPTY_FORM, parseForm, toForm, type PlaceForm } from './placeForm'

const parse = (fields: Partial<PlaceForm>) => parseForm({ ...EMPTY_FORM, name: 'Sitio', ...fields })

test('saves a place with only its name: pending, in "Otros" and without empty fields', () => {
  const result = parse({ name: '  Café Alfil ' })

  expect(result).toStrictEqual({ data: { name: 'Café Alfil', categoryId: 'other', tags: [], visited: false } })
})

test('saves every field', () => {
  expect(parse({
    name: 'Mercadillo del Río', categoryId: 'market', coordinates: '40.41, -3.70', visited: true, price: 2,
    rating: 4, setting: 'outdoor', needsBooking: false, cuisine: ' Española ', routeKm: '9,5 km',
    routeDifficulty: 'moderate', tags: ['navidad'], website: 'mercadillo.example/puestos',
    start: '2026-12-01', end: '2027-01-06', yearly: true, notes: ' Llevar efectivo\nIr pronto ',
  })).toStrictEqual({ data: FULL_PLACE })
})

test('a new form has nothing written', () => {
  expect(parseForm(EMPTY_FORM)).toEqual({ errors: { name: 'Escribe un nombre.' } })
})

test('a place with only its name leaves the rest of the form empty', () => {
  expect(toForm({ name: 'Bar', categoryId: 'bar', tags: [], visited: false }))
    .toEqual({ ...EMPTY_FORM, name: 'Bar', categoryId: 'bar' })
})

test('rejects a blank name', () => {
  expect(parse({ name: '   ' })).toEqual({ errors: { name: 'Escribe un nombre.' } })
})

test('reports every wrong field at once', () => {
  expect(parse({ coordinates: 'Madrid', routeKm: 'mucho', website: 'nada', start: '2026-02-02', end: '2026-02-01' }))
    .toEqual({
      errors: {
        coordinates: 'No reconozco estas coordenadas. Ejemplo: 40.41, -3.70',
        routeKm: 'Escribe solo los kilómetros. Ejemplo: 9,5',
        website: 'Esta dirección web no es válida.',
        dates: 'La fecha final es anterior a la inicial.',
      },
    })
})

test('treats blank fields as no data', () => {
  const blank = ' '

  expect(parse({ coordinates: blank, routeKm: blank, website: blank, cuisine: blank, notes: blank }))
    .toStrictEqual(parse({}))
})

test.each([['9', 9], ['9,5', 9.5], ['9.25', 9.25], [' 12 km ', 12], ['12KM', 12], ['1234,56', 1234.56]])(
  'reads the route distance "%s"', (routeKm, expected) => {
    expect(parse({ routeKm })).toMatchObject({ data: { routeKm: expected } })
  },
)

test.each(['0', '-3', '9 millas', 'a 9', '9,555', '12345', 'km'])('rejects the route distance "%s"', (routeKm) => {
  expect(parse({ routeKm })).toHaveProperty('errors.routeKm')
})

test.each([
  ['cafe.example', 'https://cafe.example/'],
  ['http://cafe.example/carta?dia=1', 'http://cafe.example/carta?dia=1'],
  ['HTTPS://Cafe.example', 'https://cafe.example/'],
  ['cafe.example/?web=https://otra.example', 'https://cafe.example/?web=https://otra.example'],
])('completes the address "%s"', (website, expected) => {
  expect(parse({ website })).toMatchObject({ data: { website: expected } })
})

test.each(['cafe', 'dos palabras.example', 'javascript:alert(1)', 'data:text/html,hola', 'ftp://cafe'])(
  'rejects the address "%s"', (website) => {
    expect(parse({ website })).toHaveProperty('errors.website')
  },
)

test('accepts only one date', () => {
  expect(parse({ start: '2026-12-01' })).toMatchObject({ data: { dates: { start: '2026-12-01', yearly: false } } })
  expect(parse({ end: '2026-12-01' })).toStrictEqual({
    data: { name: 'Sitio', categoryId: 'other', tags: [], visited: false, dates: { end: '2026-12-01', yearly: false } },
  })
})

test('accepts a single day', () => {
  expect(parse({ start: '2026-12-01', end: '2026-12-01' })).toHaveProperty('data.dates')
})

test('accepts yearly dates in any order, because they can cross the end of the year', () => {
  expect(parse({ start: '2026-12-01', end: '2026-01-06', yearly: true })).toHaveProperty('data.dates.yearly', true)
})

test.each([{ start: '2026-12-01' }, { end: '2026-12-01' }])('needs both dates to repeat them: %o', (dates) => {
  expect(parse({ ...dates, yearly: true })).toEqual({
    errors: { dates: 'Para repetirlas cada año, pon las dos fechas.' },
  })
})

test.each([{ start: '12026-12-01' }, { end: '12026-12-01' }])('does not accept a year with five digits: %o', (dates) => {
  expect(parse(dates)).toEqual({ errors: { dates: 'Escribe el año con cuatro cifras.' } })
})

test('ignores "every year" without dates', () => {
  expect(parse({ yearly: true })).toStrictEqual(parse({}))
})

test('editing a place without changes keeps it identical', () => {
  return fc.assert(fc.property(placeDataArbitrary, (data) => {
    expect(parseForm(toForm(data))).toStrictEqual({ data })
  }))
})
