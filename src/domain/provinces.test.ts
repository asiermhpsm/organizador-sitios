import { expect, test } from 'vitest'
import { COMMUNITIES, isProvince, markedProvinces } from './provinces'

test('there are 17 communities with 50 provinces, and Ceuta and Melilla apart', () => {
  const counted = COMMUNITIES.filter(({ counts }) => counts)

  expect(counted).toHaveLength(17)
  expect(counted.flatMap(({ provinces }) => provinces)).toHaveLength(50)
  expect(COMMUNITIES.at(-1)).toEqual({
    name: 'Ciudades autónomas', counts: false, provinces: [{ code: 'ES-CE', name: 'Ceuta' }, { code: 'ES-ML', name: 'Melilla' }],
  })
})

test('the communities and their provinces are in order, without repeated ones', () => {
  const names = COMMUNITIES.map(({ name }) => name).slice(0, -1)
  const provinces = COMMUNITIES.flatMap((community) => community.provinces)
  const inOrder = (list: string[]) => [...list].sort((a, b) => a.localeCompare(b, 'es'))

  expect(names).toEqual(inOrder(names))
  for (const community of COMMUNITIES) {
    const own = community.provinces.map(({ name }) => name)
    expect(own).toEqual(inOrder(own))
  }
  expect(new Set(provinces.map(({ code }) => code)).size).toBe(52)
  expect(new Set(provinces.map(({ name }) => name)).size).toBe(52)
})

test('tells a province from a country', () => {
  expect(['ES-M', 'ES-CE', 'ES', 'M', 'ES-XX', 'IT'].filter(isProvince)).toEqual(['ES-M', 'ES-CE'])
})

test('only the provinces marked as visited are returned', () => {
  expect(markedProvinces([
    { id: 'ES-M', state: 'visited', updatedAt: 1 }, { id: 'ES-B', state: 'wanted', updatedAt: 1 }, { id: 'IT', state: 'visited', updatedAt: 1 },
  ])).toEqual(['ES-M'])
})
