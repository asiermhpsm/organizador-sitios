import { afterEach, expect, test } from 'vitest'
import { FLORENCE, ROME } from '../../tests/fixtures/trips'
import { db } from './database'
import { setHome } from './settings'

afterEach(async () => {
  await db.delete()
  await db.open()
})

test('there is only one home', async () => {
  await setHome(ROME)
  await setHome(FLORENCE)

  expect(await db.settings.toArray()).toEqual([{ id: 'home', city: FLORENCE }])
})
