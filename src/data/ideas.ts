import type { Idea, IdeaData } from '../domain/idea'
import { db } from './database'

/** Saves a new idea and returns its id. */
export async function addIdea(data: IdeaData): Promise<string> {
  const now = Date.now()
  const idea: Idea = { ...data, id: crypto.randomUUID(), createdAt: now, updatedAt: now }
  await db.ideas.add(idea)
  return idea.id
}

/** Replaces everything the user wrote about an idea. */
export async function updateIdea(id: string, data: IdeaData): Promise<void> {
  await db.transaction('rw', db.ideas, async () => {
    const saved = await getIdea(id)
    await db.ideas.put({ ...data, id, createdAt: saved.createdAt, updatedAt: Date.now() })
  })
}

/** Marks an idea as bought or still to buy. */
export async function setBought(id: string, bought: boolean): Promise<void> {
  await db.transaction('rw', db.ideas, async () => {
    await getIdea(id)
    await db.ideas.update(id, { bought, updatedAt: Date.now() })
  })
}

/** Deletes an idea for good. */
export async function deleteIdea(id: string): Promise<void> {
  await db.ideas.delete(id)
}

async function getIdea(id: string): Promise<Idea> {
  const idea = await db.ideas.get(id)
  if (!idea) throw new Error(`Idea ${id} does not exist`)
  return idea
}
