import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { samplePhoto } from '../../tests/fixtures/photos'
import { placeDataArbitrary } from '../../tests/fixtures/places'
import { ROME } from '../../tests/fixtures/trips'
import { draftTitle, hasChanges, resumeForm, type Draft, type OpenDraft, type Written } from './draft'
import { EMPTY_IDEA_FORM } from './ideaForm'
import { EMPTY_FORM, toForm, type PlaceForm } from './placeForm'
import { EMPTY_TRIP_FORM } from './tripForm'

const write = <F extends object>(form: F, more: Partial<Written<F>> = {}): Written<F> => ({ form, texts: {}, photos: [], ...more })

/** As the database returns it, without the fields that are undefined. */
const keep = <T,>(value: T) => JSON.parse(JSON.stringify(value)) as T

const draftOf = (before: Written, written: Written, more: Partial<OpenDraft> = {}): OpenDraft =>
  ({ id: 'draft', savedAt: 1, kind: 'place', written: keep(written), before: keep(before), added: [], ...more })

describe('hasChanges', () => {
  const before = write(EMPTY_FORM, { photos: ['a', 'b'] })

  test.each([
    ['nothing', {}, false],
    ['a field', { form: { ...EMPTY_FORM, name: 'Bar' } }, true],
    ['a label half written', { texts: { tag: 'oto' } }, true],
    ['the order of the photos', { photos: ['b', 'a'] }, true],
    ['a field removed that was already empty', { form: { ...EMPTY_FORM, price: undefined } }, false],
  ])('with a change in %s', (_name, change, expected) => {
    expect(hasChanges(before, { ...before, ...change })).toBe(expected)
  })
})

describe('draftTitle', () => {
  const titleOf = (kind: Draft['kind'], form: object) => draftTitle({ id: '', savedAt: 1, kind, written: write(form), before: write({}) })

  test.each<[string, Draft['kind'], object]>([
    ['Bar', 'place', { ...EMPTY_FORM, name: ' Bar ' }],
    ['Sitio sin nombre', 'place', { ...EMPTY_FORM, name: ' ', notes: 'x' }],
    ['Dado', 'idea', { ...EMPTY_IDEA_FORM, name: 'Dado' }],
    ['Idea sin nombre', 'idea', EMPTY_IDEA_FORM],
    ['Luna de miel', 'trip', { ...EMPTY_TRIP_FORM, name: 'Luna de miel', cities: [ROME] }],
    ['Roma', 'trip', { ...EMPTY_TRIP_FORM, name: ' ', cities: [ROME] }],
    ['Italia', 'trip', { ...EMPTY_TRIP_FORM, countries: ['IT'] }],
    ['Viaje sin nombre', 'trip', EMPTY_TRIP_FORM],
    ['Sitio sin nombre', 'place', {}],
  ])('is «%s» for a %s', (title, kind, form) => {
    expect(titleOf(kind, form)).toBe(title)
  })
})

describe('resumeForm', () => {
  test('without a draft, the form stays as it is', () => {
    const now = write(EMPTY_FORM)
    expect(resumeForm(now)).toBe(now)
  })

  test('returns exactly what was written if nothing changed meanwhile', () => {
    return fc.assert(fc.property(placeDataArbitrary, placeDataArbitrary, (saved, written) => {
      const now = write(toForm(saved))
      const after = write(toForm(written), { texts: { tag: 'a' } })
      expect(keep(resumeForm(now, draftOf(now, after)))).toEqual(keep(after))
    }))
  })

  test('keeps what changed meanwhile in the fields that the user did not touch', () => {
    const before: PlaceForm = { ...EMPTY_FORM, name: 'Bar', notes: 'Antes', price: 2 }
    const draft = draftOf(write(before), write({ ...before, notes: 'Después', price: undefined }))

    const { form } = resumeForm(write<PlaceForm>({ ...before, visited: true, rating: 4, notes: 'Otra' }), draft)

    expect(form).toMatchObject({ name: 'Bar', visited: true, rating: 4, notes: 'Después' })
    expect(form.price).toBeUndefined()
  })

  test('has the fields that did not exist when the draft was left', () => {
    const { name, notes } = EMPTY_FORM
    const draft = draftOf(write({ name, notes }), write({ name: 'Bar', notes }))
    expect(resumeForm(write(EMPTY_FORM), draft).form).toEqual({ ...EMPTY_FORM, name: 'Bar' })
  })

  test('keeps the photos of the draft that still exist, in their order', () => {
    const photo = samplePhoto('new')
    const before = write(EMPTY_FORM, { photos: ['deleted', 'saved'] })
    const draft = draftOf(before, { ...before, photos: ['new', 'deleted', 'saved', 'lost'] }, { added: [photo] })

    expect(resumeForm(write(EMPTY_FORM, { photos: ['saved'] }), draft).photos).toEqual(['new', 'saved'])
  })

  test('has the photos of now if the draft did not touch them', () => {
    const before = write(EMPTY_FORM, { photos: ['old'] })
    const draft = draftOf(before, { ...before, texts: { tag: 'a' } })
    expect(resumeForm(write(EMPTY_FORM, { photos: ['one', 'two'] }), draft).photos).toEqual(['one', 'two'])
  })
})
