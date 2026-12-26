import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { FULL_PLACE, placeDataArbitrary } from '../../tests/fixtures/places'
import { EMPTY_FORM, hasMoreThanName, parseForm, toForm, upgradePlaceForm, type PlaceForm } from './placeForm'

const parse = (fields: Partial<PlaceForm>) => parseForm({ ...EMPTY_FORM, name: 'Sitio', ...fields })

test('saves a place with only its name: pending, in "Otros" and without empty fields', () => {
  const result = parse({ name: '  Café Alfil ' })

  expect(result).toStrictEqual({ data: { name: 'Café Alfil', categoryId: 'other', tags: [], visited: false } })
})

test('saves every field', () => {
  expect(parse({
    name: 'Mercadillo del Río', categoryId: 'market', locations: [{ lat: 40.41, lng: -3.7 }], visited: true, price: 2,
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
  expect(parse({ routeKm: 'mucho', website: 'nada', start: '2026-02-02', end: '2026-02-01' }))
    .toEqual({
      errors: {
        routeKm: 'Escribe solo los kilómetros. Ejemplo: 9,5',
        website: 'Esta dirección web no es válida.',
        dates: 'La fecha final es anterior a la inicial.',
      },
    })
})

test('treats blank fields as no data', () => {
  const blank = ' '

  expect(parse({ routeKm: blank, website: blank, cuisine: blank, notes: blank }))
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

test('saves several locations, in their order', () => {
  const withoutLocations = { name: 'Sitio', categoryId: 'other', tags: [], visited: false }
  const [sol, north] = [{ lat: 40.4169, lng: -3.7035, label: 'Sol' }, { lat: 40.4345, lng: -3.7038 }]

  expect(parse({ locations: [{ ...sol, label: ' Sol ' }, { ...north, label: ' ' }] }))
    .toStrictEqual({ data: { ...withoutLocations, location: sol, moreLocations: [north] } })
})

test('reads what was left in a draft before the locations were chosen in their own screen', () => {
  const [sol, north] = [{ lat: 40.4169, lng: -3.7035, label: 'Sol' }, { lat: 40.4345, lng: -3.7038 }]
  const written = (form: object) => ({ form, texts: { tag: 'a' }, photos: ['p'] })
  const upgraded = (form: object) => upgradePlaceForm(written({ name: 'Bar', ...form }))

  // The one being written goes where it was, without the empty zone.
  expect(upgraded({ coordinates: '40.4345, -3.7038', label: '', closed: [sol], openAt: 0 }))
    .toStrictEqual(written({ name: 'Bar', locations: [north, sol] }))
  expect(upgraded({ coordinates: '40.4169, -3.7035', label: ' Sol ', closed: [north], openAt: 1 }))
    .toStrictEqual(written({ name: 'Bar', locations: [north, sol] }))
  // All closed, none, and something that is not a location.
  expect(upgraded({ coordinates: '', label: '', closed: [sol, north] })).toStrictEqual(written({ name: 'Bar', locations: [sol, north] }))
  expect(upgraded({ coordinates: '', label: '', closed: [], openAt: 0 })).toStrictEqual(written({ name: 'Bar', locations: [] }))
  expect(upgraded({ coordinates: 'Mad', label: '', closed: [sol], openAt: 1 })).toStrictEqual(written({ name: 'Bar', locations: [sol] }))
  // One of now stays as it is.
  const now = written({ name: 'Bar', locations: [sol] })
  expect(upgradePlaceForm(now)).toBe(now)
})

test.each<[string, Partial<PlaceForm>, boolean, boolean]>([
  ['nothing', {}, false, false],
  ['an empty text', { notes: '', categoryId: undefined }, false, false],
  ['the location', { locations: [{ lat: 1, lng: 1, label: 'Sol' }] }, true, false],
  ['the category', { categoryId: 'cafe' }, true, true],
  ['the notes', { notes: 'Ir pronto' }, true, true],
  ['the tags', { tags: ['ajedrez'] }, true, true],
  ['that it is visited', { visited: true }, true, true],
])('besides the name, %s would be lost', (_case, fields, withLocations, withoutThem) => {
  const form = { ...EMPTY_FORM, name: 'Bar', ...fields }

  expect(hasMoreThanName(form, { locations: true })).toBe(withLocations)
  expect(hasMoreThanName(form, { locations: false })).toBe(withoutThem)
})
