import { useEffect, useState } from 'react'
import { deleteDraft, saveDraft, saveDraftPhotos } from '../data/drafts'
import { hasChanges, resumeForm, type Draft, type OpenDraft, type Written } from '../domain/draft'
import type { PhotoChange } from '../domain/photo'

/** Without room in the phone nothing is kept, but the form still works. */
const ignore = () => undefined

/** Returns what a form starts with: what it would have, and what was left written in it. */
export function useStart<F extends object>(form: () => F, photos: string[] = [], draft?: OpenDraft) {
  const [start] = useState(() => {
    const before: Written<F> = { form: form(), texts: {}, photos }
    return { before, now: resumeForm(before, draft) }
  })
  return start
}

interface DraftOptions {
  kind: Draft['kind']
  /** What is being edited, if it is not something new. */
  itemId?: string
  /** Draft that is being continued. */
  draft?: OpenDraft
  /** What the form had before the user wrote anything. */
  before: Written
  form: object
  texts?: Written['texts']
  photos: PhotoChange
}

/**
 * Keeps what is written in a form while it is open, so that it is not lost if the phone closes the app or the user
 * leaves with the gesture. Returns how to forget it, when it is saved or given up. `next` is what the form has then,
 * if it stays open for something else.
 */
export function useDraft({ kind, itemId, draft, before, form, texts = {}, photos }: DraftOptions) {
  const [{ id, start }, setCurrent] = useState(() => ({ id: draft?.id ?? crypto.randomUUID(), start: before }))
  // As text, to know whether anything changed.
  const content = JSON.stringify({ form, texts, photos: photos.ids } satisfies Written)
  const { added } = photos

  useEffect(() => {
    const written = JSON.parse(content) as Written
    const change = hasChanges(start, written)
      ? saveDraft({ id, kind, ...(itemId && { itemId }), written, before: start })
      : deleteDraft(id)
    change.catch(ignore)
  }, [id, kind, itemId, start, content])

  useEffect(() => {
    if (added.length > 0) saveDraftPhotos(id, added).catch(ignore)
  }, [id, added])

  return async (next?: Written) => {
    await deleteDraft(id).catch(ignore)
    if (next) setCurrent({ id: crypto.randomUUID(), start: next })
  }
}
