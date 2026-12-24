import { beforeEach, expect, test, vi } from 'vitest'

const read = vi.fn<() => { default: string }>()

beforeEach(() => {
  vi.resetModules()
  read.mockReset().mockReturnValue({ default: 'IT\tRoma\t\t41.89\t12.48' })
  vi.doMock('../geo/cities.txt?raw', read)
})

test('reads the list once, however many times it is asked for', async () => {
  const { loadCities } = await import('./cityList')

  const [first, second] = await Promise.all([loadCities(), loadCities()])

  expect(first.map(({ city }) => city.name)).toEqual(['Roma'])
  expect(second).toBe(first)
  expect(await loadCities()).toBe(first)
  expect(read).toHaveBeenCalledTimes(1)
})

test('if it cannot be read, it is tried again the next time', async () => {
  read.mockImplementationOnce(() => { throw new Error('Load failed') })
  const { loadCities } = await import('./cityList')

  await expect(loadCities()).rejects.toThrow()

  expect(await loadCities()).toHaveLength(1)
})
