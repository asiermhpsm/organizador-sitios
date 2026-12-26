import { expect, test as base } from '@playwright/test'
import { answerWithMap, isOfMap, isOutside } from './fakeMap'

export * from '@playwright/test'

/**
 * No test may reach a real service. The maps are always invented, and any other call that a test does not expect
 * makes it fail.
 */
export const test = base.extend<{ outside: undefined }>({
  outside: [async ({ context }, provide) => {
    const calls: string[] = []
    await context.route(isOutside, async (route) => {
      const url = new URL(route.request().url())
      if (isOfMap(url)) {
        await answerWithMap(route)
        return
      }
      calls.push(url.href)
      await route.abort()
    })
    await provide(undefined)
    expect(calls, 'calls to real services').toEqual([])
  }, { auto: true }],
})
