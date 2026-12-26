import Dexie, { type EntityTable } from 'dexie'
import type { Draft, OpenDraft } from '../domain/draft'
import type { Photo } from '../domain/photo'

/**
 * What is being written, in a database of its own: it is not part of the saved data nor of the copies, and nothing
 * that happens here can affect them.
 */
export const draftsDb = new Dexie('rincones-drafts') as Dexie & {
  drafts: EntityTable<Draft, 'id'>
  /** Apart from the texts, which are saved with each key. */
  photos: EntityTable<{ id: string; added: Photo[] }, 'id'>
}

draftsDb.version(1).stores({ drafts: 'id', photos: 'id' })

/** Keeps what is written in a form, in place of what it had. */
export async function saveDraft(draft: Omit<Draft, 'savedAt'>): Promise<void> {
  await draftsDb.drafts.put({ ...draft, savedAt: Date.now() })
}

/** Keeps the photos of a form that are not saved yet. */
export async function saveDraftPhotos(id: string, added: Photo[]): Promise<void> {
  await draftsDb.photos.put({ id, added })
}

/** Forgets a draft with its photos. */
export async function deleteDraft(id: string): Promise<void> {
  await draftsDb.transaction('rw', draftsDb.drafts, draftsDb.photos, async () => {
    await draftsDb.drafts.delete(id)
    await draftsDb.photos.delete(id)
  })
}

/** Returns the drafts without their photos, the latest first. */
export async function readDrafts(): Promise<Draft[]> {
  return (await draftsDb.drafts.toArray()).sort((a, b) => b.savedAt - a.savedAt)
}

/** Reads the photos of a draft, to continue it. */
export async function openDraft(draft: Draft): Promise<OpenDraft> {
  return { ...draft, added: (await draftsDb.photos.get(draft.id))?.added ?? [] }
}
