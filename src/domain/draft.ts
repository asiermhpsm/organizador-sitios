import type { Photo } from './photo'
import { tripTitle } from './trip'
import type { TripForm } from './tripForm'

/** Everything that a form has at a given moment. */
export interface Written<F extends object = object> {
  form: F
  /** What is typed in the boxes that add labels one by one, and is not one of them yet. */
  texts: Partial<Record<string, string>>
  /** Ids of the photos, the main one first. */
  photos: string[]
}

/** A form that was left without saving it or giving it up. */
export interface Draft {
  id: string
  /** Milliseconds. */
  savedAt: number
  kind: 'place' | 'idea' | 'trip'
  /** What was being edited. Absent for something new. */
  itemId?: string
  written: Written
  /** What the form had when it was opened. */
  before: Written
}

/** A draft that is going to be continued, with its photos that are not saved anywhere else. */
export interface OpenDraft extends Draft {
  added: Photo[]
}

const NAMELESS: Record<Draft['kind'], string> = {
  place: 'Sitio sin nombre', idea: 'Idea sin nombre', trip: 'Viaje sin nombre',
}

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Says whether something would be lost if the form were closed. */
export function hasChanges(before: Written, now: Written): boolean {
  return !isSame(before, now)
}

/** Returns what the user would call a draft. */
export function draftTitle({ kind, written: { form } }: Draft): string {
  const name = 'name' in form && typeof form.name === 'string' ? form.name.trim() : ''
  // The form of a trip has what its title needs.
  return name || (kind === 'trip' && tripTitle({ ...form as TripForm, name })) || NAMELESS[kind]
}

/**
 * Fills a form with what was left in a draft. What the user did not touch is as it is now, because it can have changed
 * since then, and the photos that no longer exist are left out.
 */
export function resumeForm<F extends object>(now: Written<F>, draft?: OpenDraft): Written<F> {
  if (!draft) return now
  const { written, before, added } = draft
  const [old, last] = [before.form, written.form].map((form) => new Map<string, unknown>(Object.entries(form)))
  // An emptied field is only in what there was before.
  const touched = [...new Set([...old.keys(), ...last.keys()])]
    .filter((field) => !isSame(old.get(field), last.get(field)))
    .map((field) => [field, last.get(field)] as const)
  const photos = isSame(written.photos, before.photos) ? now.photos : written.photos
  return {
    form: { ...now.form, ...Object.fromEntries(touched) },
    texts: written.texts,
    photos: photos.filter((id) => now.photos.includes(id) || added.some((photo) => photo.id === id)),
  }
}
