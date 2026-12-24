import Dexie, { type EntityTable } from 'dexie'
import { INITIAL_CATEGORIES, type Category } from '../domain/category'
import type { Idea } from '../domain/idea'
import type { Bytes } from '../domain/photo'
import type { Place } from '../domain/place'
import type { City, Mark, Trip } from '../domain/trip'

/** Saved JPEG file. The bytes are kept instead of a `Blob`, because Safari has had errors saving those. */
export interface SavedImage {
  id: string
  bytes: Bytes
}

/** Something that there is only one of. */
export interface Setting {
  id: 'home'
  city: City
}

/**
 * Local database. Published versions are never edited: a change in the format adds a new
 * `version` with its `upgrade`, and a fixture of the previous one in `tests/fixtures`.
 */
export const db = new Dexie('rincones') as Dexie & {
  places: EntityTable<Place, 'id'>
  ideas: EntityTable<Idea, 'id'>
  categories: EntityTable<Category, 'id'>
  /** Apart from their thumbnails, so that the lists do not load the large ones. */
  photos: EntityTable<SavedImage, 'id'>
  thumbnails: EntityTable<SavedImage, 'id'>
  trips: EntityTable<Trip, 'id'>
  marks: EntityTable<Mark, 'id'>
  settings: EntityTable<Setting, 'id'>
}

db.version(1).stores({ places: 'id', categories: 'id' })
// The tables that are not mentioned stay as they are.
db.version(2).stores({ ideas: 'id' })
db.version(3).stores({ photos: 'id', thumbnails: 'id' })
db.version(4).stores({ trips: 'id', marks: 'id', settings: 'id' })

db.on('populate', (transaction) => transaction.table('categories').bulkAdd(INITIAL_CATEGORIES))
