import { expect, test } from 'vitest'
import { FULL_PLACE, samplePlace } from '../../tests/fixtures/places'
import { countPlaces, describeDates, describeDetails } from './describe'

test('writes a number of places', () => {
  expect([0, 1, 2].map(countPlaces)).toEqual(['0 sitios', '1 sitio', '2 sitios'])
})

test.each([
  [{ start: '2026-12-01', end: '2027-01-06', yearly: false }, 'Del 1 de diciembre de 2026 al 6 de enero de 2027'],
  [{ start: '2026-12-01', end: '2027-01-06', yearly: true }, 'Del 1 de diciembre al 6 de enero, cada año'],
  [{ start: '2026-12-01', yearly: false }, 'Desde el 1 de diciembre de 2026'],
  [{ end: '2027-01-06', yearly: false }, 'Hasta el 6 de enero de 2027'],
])('describes the dates %o', (dates, expected) => {
  expect(describeDates(dates)).toBe(expected)
})

test('describes every detail in order', () => {
  expect(describeDetails(FULL_PLACE)).toEqual([
    { label: 'Precio', value: '€€' },
    { label: 'Cocina', value: 'Española' },
    { label: 'Distancia de la ruta', value: '9,5 km' },
    { label: 'Dificultad', value: 'Moderada' },
    { label: 'Ambiente', value: 'Exterior' },
    { label: 'Hay que reservar', value: 'No' },
    { label: 'Fechas', value: 'Del 1 de diciembre al 6 de enero, cada año' },
    { label: 'Etiquetas', value: 'navidad' },
  ])
})

test('describes the other options', () => {
  const place = samplePlace({ price: 4, routeDifficulty: 'easy', setting: 'indoor', needsBooking: true, tags: ['a', 'b'] })

  expect(describeDetails(place).map(({ value }) => value)).toEqual(['€€€€', 'Fácil', 'Interior', 'Sí', 'a, b'])
  expect(describeDetails(samplePlace({ price: 1, routeDifficulty: 'hard' })).map(({ value }) => value)).toEqual(['€', 'Difícil'])
  expect(describeDetails(samplePlace({ price: 3 })).map(({ value }) => value)).toEqual(['€€€'])
})

test('leaves out what has no data', () => {
  expect(describeDetails(samplePlace())).toEqual([])
})
