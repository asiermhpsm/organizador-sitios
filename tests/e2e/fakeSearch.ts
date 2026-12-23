import type { Page } from '@playwright/test'

/** Answers the searches with this instead of the real service. Returns every address called outside the app. */
export async function fakeSearch(page: Page, answer: object, status = 200): Promise<string[]> {
  const calls: string[] = []
  await page.route((url) => url.hostname !== 'localhost', async (route) => {
    calls.push(route.request().url())
    await route.fulfill({ json: answer, status })
  })
  return calls
}
