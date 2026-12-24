import { useLiveQuery } from 'dexie-react-hooks'
import { createContext } from 'react'
import { db } from '../data/database'
import { photoUrl } from '../platform/images'

/** Address of the thumbnail of each photo. */
type Thumbnails = ReadonlyMap<string, string>

const NONE: Thumbnails = new Map()

/**
 * Addresses already created. A photo never changes, so its address is always good. Those of the deleted
 * photos stay until the app is closed: they are few and small.
 */
const urls = new Map<string, string>()

/** Thumbnails for the lists of all the screens. */
export const ThumbnailsContext = createContext(NONE)

/** Returns the saved thumbnails and keeps them up to date. */
export function useThumbnails(): Thumbnails {
  return useLiveQuery(async () => {
    try {
      // All at once: Safari needs much longer to read them one by one, even if only some are missing.
      for (const { id, bytes } of await db.thumbnails.toArray()) {
        if (!urls.has(id)) urls.set(id, photoUrl(bytes))
      }
      return new Map(urls)
    } catch {
      // The lists are still useful without them.
      return NONE
    }
  }) ?? NONE
}
