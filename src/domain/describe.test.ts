import { expect, test } from 'vitest'
import { FULL_IDEA, sampleIdea } from '../../tests/fixtures/ideas'
import { FULL_PLACE, samplePlace } from '../../tests/fixtures/places'
import {
  countIdeas, countPhotos, countPlaces, countSpots, describeDates, describeDetails, describeIdeaDetails, describeRecipients,
  formatEuros, joinWords,
} from './describe'

test('writes a number of places', () => {
  expect([0, 1, 2].map(countPlaces)).toEqual(['0 sitios', '1 sitio', '2 sitios'])
})

test('writes a number of ideas', () => {
  expect([0, 1, 2].map(countIdeas)).toEqual(['0 ideas', '1 idea', '2 ideas'])
})

test('writes a number of photos', () => {
  expect([0, 1, 2].map(countPhotos)).toEqual(['0 fotos', '1 foto', '2 fotos'])
})

test.each([
  [1, 0, 1, '1 sitio y 1 foto'], [0, 2, 3, '2 ideas y 3 fotos'], [1, 2, 3, '1 sitio, 2 ideas y 3 fotos'], [1, 2, 0, '1 sitio y 2 ideas'],
])('writes %i places, %i ideas and %i photos', (places, ideas, photos, expected) => {
  expect(countSpots(places, ideas, photos)).toBe(expected)
})

test.each([
  [0, 0, '0 sitios'], [2, 0, '2 sitios'], [0, 1, '1 idea'], [1, 2, '1 sitio y 2 ideas'],
])('writes %i places and %i ideas', (places, ideas, expected) => {
  expect(countSpots(places, ideas)).toBe(expected)
})

test('joins words', () => {
  expect([['a'], ['a', 'b'], ['a', 'b', 'c']].map(joinWords)).toEqual(['a', 'a y b', 'a, b y c'])
})

test.each([[0, '0 €'], [25, '25 €'], [24.5, '24,50 €'], [24.95, '24,95 €'], [0.05, '0,05 €'], [1500, '1500 €'], [12500, '12.500 €']])(
  'writes %d euros',
  (price, expected) => { expect(formatEuros(price)).toBe(expected) },
)

test('writes who an idea is for', () => {
  expect(describeRecipients(sampleIdea({ recipients: ['Ana', 'Luis'] }))).toBe('Para Ana, Luis')
  expect(describeRecipients(sampleIdea())).toBe('')
})

test('describes an idea in order, leaving out what has no data', () => {
  expect(describeIdeaDetails(FULL_IDEA)).toEqual([
    { label: 'Para quién', value: 'Marta, Luis' }, { label: 'Ocasión', value: 'Cumpleaños' },
    { label: 'Precio', value: '24,95 €' }, { label: 'Tienda', value: 'Librería El Peón' },
  ])
  expect(describeIdeaDetails(sampleIdea({ occasions: ['Boda', 'Navidad'] })))
    .toEqual([{ label: 'Ocasión', value: 'Boda, Navidad' }])
  expect(describeIdeaDetails(sampleIdea({ price: 0 }))).toEqual([{ label: 'Precio', value: '0 €' }])
  expect(describeIdeaDetails(sampleIdea())).toEqual([])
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
