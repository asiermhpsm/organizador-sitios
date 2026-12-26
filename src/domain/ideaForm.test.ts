import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { FULL_IDEA, ideaDataArbitrary } from '../../tests/fixtures/ideas'
import { EMPTY_IDEA_FORM, parseIdeaForm, toIdeaForm, upgradeIdeaForm, type IdeaForm } from './ideaForm'

const parse = (fields: Partial<IdeaForm>) => parseIdeaForm({ ...EMPTY_IDEA_FORM, name: 'Dado', ...fields })

test('only the name is needed, and what is empty is not saved', () => {
  expect(parse({ name: '  Dado ', price: ' ', website: ' ', shop: ' ', notes: ' ' })).toStrictEqual({
    data: { name: 'Dado', recipients: [], occasions: [], bought: false },
  })
})

test('reads every field, cleaning the spaces', () => {
  expect(parseIdeaForm({
    name: ' Libro de aperturas ', recipients: ['Marta', 'Luis'], occasions: ['Cumpleaños'], bought: true,
    price: ' 24,95 € ', website: ' libreria.example/aperturas ', shop: ' Librería El Peón ',
    location: { lat: 40.41, lng: -3.7 }, notes: ' Tapa dura\nCon dedicatoria ',
  })).toStrictEqual({ data: FULL_IDEA })
})

test('fills the form as the user would write it', () => {
  expect(toIdeaForm(FULL_IDEA)).toEqual({
    name: 'Libro de aperturas', recipients: ['Marta', 'Luis'], occasions: ['Cumpleaños'], bought: true,
    price: '24,95', website: 'https://libreria.example/aperturas', shop: 'Librería El Peón',
    location: { lat: 40.41, lng: -3.7 }, notes: 'Tapa dura\nCon dedicatoria',
  })
  expect(toIdeaForm({ name: 'Dado', recipients: [], occasions: [], bought: false }))
    .toEqual({ ...EMPTY_IDEA_FORM, name: 'Dado' })
})

test('opening and saving any idea changes nothing', () => fc.assert(
  fc.property(ideaDataArbitrary, (idea) => {
    expect(parseIdeaForm(toIdeaForm(idea))).toStrictEqual({ data: idea })
  }),
))

test.each([
  ['25', 25], ['25€', 25], ['25 €', 25], ['24,95', 24.95], ['24.9', 24.9], ['0', 0], ['999999,99', 999999.99],
])('reads %s as a price', (price, expected) => {
  expect(parse({ price })).toMatchObject({ data: { price: expected } })
})

test.each(['1.500', '1.500,00', '-5', 'x25', '25x', '20-30', '1000000', '24,955', '€', ',5'])(
  'does not read %s as a price',
  (price) => {
    expect(parse({ price }))
      .toEqual({ errors: { price: 'Escribe solo los euros, sin punto de miles. Ejemplo: 24,95' } })
  },
)

test('reads the drafts of when the coordinates were written by hand', () => {
  const written = (form: object) => ({ form: { name: 'Libro', ...form }, texts: { recipient: 'a' }, photos: ['p'] })

  expect(upgradeIdeaForm(written({ coordinates: '40.41, -3.70' }))).toStrictEqual(written({ location: { lat: 40.41, lng: -3.7 } }))
  expect(upgradeIdeaForm(written({ coordinates: '' }))).toStrictEqual(written({}))
  expect(upgradeIdeaForm(written({ coordinates: 'Mad' }))).toStrictEqual(written({}))
  // One of now stays as it is.
  const now = written({ location: { lat: 40.41, lng: -3.7 } })
  expect(upgradeIdeaForm(now)).toBe(now)
})

test('explains every wrong field at once', () => {
  expect(parse({ name: ' ', price: 'barato', website: 'una web' })).toEqual({
    errors: {
      name: 'Escribe un nombre.',
      price: 'Escribe solo los euros, sin punto de miles. Ejemplo: 24,95',
      website: 'Esta dirección web no es válida.',
    },
  })
})
