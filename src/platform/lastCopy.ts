import type { LastCopy } from '../domain/lastCopy'

/** Apart from the saved data: it says something of this phone, so it is neither copied nor restored. */
const KEY = 'rincones-last-copy'

/** Returns when the last copy was made in this phone. Undefined if it is not known. */
export function readLastCopy(): LastCopy | undefined {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (typeof saved !== 'object' || saved === null || !('at' in saved) || typeof saved.at !== 'number') return undefined
    return { at: saved.at, withoutPhotos: 'withoutPhotos' in saved && saved.withoutPhotos === true }
  } catch {
    return undefined
  }
}

/** Remembers the last copy. It never fails: the copy is already made. */
export function saveLastCopy(copy: LastCopy): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(copy))
  } catch {
    // Without space or permission, the date is not known.
  }
}
