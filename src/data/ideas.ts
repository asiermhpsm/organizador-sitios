import type { Idea, IdeaData } from '../domain/idea'
import type { PhotoChange } from '../domain/photo'
import { db } from './database'
import { deletePhotos, savePhotos } from './photos'

/** Saves a new idea with its photos and returns its id. */
export async function addIdea(data: IdeaData, photos?: PhotoChange): Promise<string> {
  const now = Date.now()
  const id = crypto.randomUUID()
  await db.transaction('rw', db.ideas, db.photos, db.thumbnails, async () => {
    await db.ideas.add({ ...data, id, createdAt: now, updatedAt: now, ...await savePhotos([], photos) })
  })
  return id
}

/** Replaces everything the user wrote about an idea. Its photos only change if they are given. */
export async function updateIdea(id: string, data: IdeaData, photos?: PhotoChange): Promise<void> {
  await db.transaction('rw', db.ideas, db.photos, db.thumbnails, async () => {
    const { createdAt, photos: saved = [] } = await getIdea(id)
    await db.ideas.put({ ...data, id, createdAt, updatedAt: Date.now(), ...await savePhotos(saved, photos) })
  })
}

/** Marks an idea as bought or still to buy. */
export async function setBought(id: string, bought: boolean): Promise<void> {
  await db.transaction('rw', db.ideas, async () => {
    await getIdea(id)
    await db.ideas.update(id, { bought, updatedAt: Date.now() })
  })
}

/** Deletes an idea and its photos for good. */
export async function deleteIdea(id: string): Promise<void> {
  await db.transaction('rw', db.ideas, db.photos, db.thumbnails, async () => {
    await deletePhotos((await db.ideas.get(id))?.photos)
    await db.ideas.delete(id)
  })
}

async function getIdea(id: string): Promise<Idea> {
  const idea = await db.ideas.get(id)
  if (!idea) throw new Error(`Idea ${id} does not exist`)
  return idea
}
