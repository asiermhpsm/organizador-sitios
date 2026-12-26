import type { Page } from '@playwright/test'
import { isOfMap, isOutside } from './fakeMap'

/**
 * Answers the searches with this instead of the real service. Returns every address called outside the app, except
 * those of the map, which are answered apart.
 */
export async function fakeSearch(page: Page, answer: object, status = 200): Promise<string[]> {
  const calls: string[] = []
  await page.route((url) => isOutside(url) && !isOfMap(url), async (route) => {
    calls.push(route.request().url())
    await route.fulfill({ json: answer, status })
  })
  return calls
}
