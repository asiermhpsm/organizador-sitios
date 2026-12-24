import Dexie, { type EntityTable } from 'dexie'
import { INITIAL_CATEGORIES, type Category } from '../domain/category'
import type { Idea } from '../domain/idea'
import type { Place } from '../domain/place'

/**
 * Local database. Published versions are never edited: a change in the format adds a new
 * `version` with its `upgrade`, and a fixture of the previous one in `tests/fixtures`.
 */
export const db = new Dexie('rincones') as Dexie & {
  places: EntityTable<Place, 'id'>
  ideas: EntityTable<Idea, 'id'>
  categories: EntityTable<Category, 'id'>
}

db.version(1).stores({ places: 'id', categories: 'id' })
// The tables that are not mentioned stay as they are.
db.version(2).stores({ ideas: 'id' })

db.on('populate', (transaction) => transaction.table('categories').bulkAdd(INITIAL_CATEGORIES))
