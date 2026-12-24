import { expect, test } from 'vitest'
import citiesText from '../geo/cities.txt?raw'
import outlinesText from '../geo/outlines.json?raw'
import { parseCities, searchDestinations } from './cities'
import { COUNTRIES, findCountry } from './countries'
import type { Outlines } from './worldMap'

/** Checks of the files that `scripts/geography.py` writes. */
const cities = parseCities(citiesText)
const { features } = JSON.parse(outlinesText) as Outlines
const isInWorld = (lat: number, lng: number) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180

test('every country and territory is drawn once, and nothing else', () => {
  expect(features.map(({ properties }) => properties.code).sort()).toEqual(COUNTRIES.map(({ code }) => code).sort())
})

test('only Gibraltar has no outline', () => {
  expect(features.filter(({ geometry }) => geometry.type === 'Point').map(({ properties }) => properties.code)).toEqual(['GI'])
})

test('the outlines are closed, stay in the world and never cross the map from side to side', () => {
  const problems: string[] = []
  for (const { properties: { code }, geometry } of features) {
    for (const ring of geometry.type === 'Point' ? [] : geometry.coordinates.flat()) {
      if (ring.length < 4 || String(ring[0]) !== String(ring.at(-1))) problems.push(`${code} is open`)
      if (!ring.every(([lng, lat]) => isInWorld(lat, lng))) problems.push(`${code} is out of the world`)
      // The Antarctica does reach both sides, along the bottom.
      const crosses = ring.some(([lng, lat], i) => i > 0 && lat > -85 && Math.abs(lng - ring[i - 1][0]) > 180)
      if (crosses) problems.push(`${code} crosses the map`)
    }
  }
  expect(problems).toEqual([])
})

test('every city has a name, a country that exists and a position', () => {
  const wrong = cities.filter(({ city: { name, country, location } }) =>
    !name.trim() || !findCountry(country) || !isInWorld(location.lat, location.lng))

  expect(cities.length).toBeGreaterThan(30_000)
  expect(wrong).toEqual([])
})

test('every Spanish city has its province, and no other one does', () => {
  const provinces = new Set(cities.map(({ city }) => city.province).filter(Boolean))

  expect(cities.filter(({ city }) => (city.country === 'ES') !== /^ES-[A-Z]{1,2}$/.test(city.province ?? ''))).toEqual([])
  // 50 provinces, Ceuta and Melilla.
  expect(provinces.size).toBe(52)
})

test.each([
  ['londres', 'Londres, GB'], ['london', 'Londres, GB'], ['Nueva York', 'Nueva York, US'], ['new york', 'Nueva York, US'],
  ['pekin', 'Pekín, CN'], ['sevilla', 'Sevilla, ES'], ['donostia', 'San Sebastián, ES'], ['kyoto', 'Kioto, JP'],
  ['reikiavik', 'Reikiavik, IS'], ['firenze', 'Florencia, IT'], ['milano', 'Milán, IT'], ['praha', 'Praga, CZ'],
  ['münchen', 'Múnich, DE'], ['bruxelles', 'Bruselas, BE'], ['brussel', 'Bruselas, BE'], ['genève', 'Ginebra, CH'],
  ['italia', 'Italia'], ['costa de marfil', 'Costa de Marfil'],
])('the first result of "%s" is %s', (text, expected) => {
  const [first] = searchDestinations(cities, text)

  expect('city' in first ? `${first.city.name}, ${first.city.country}` : first.country.name).toBe(expected)
})

test('the cities of the same country with the same name say in which region they are', () => {
  const regions = searchDestinations(cities, 'portland').flatMap((found) => ('city' in found ? [found.region] : []))

  expect(regions.slice(0, 2)).toEqual(['Oregon', 'Maine'])
})

test('searches fast enough to do it with each letter', () => {
  const start = performance.now()
  for (const text of ['m', 'ma', 'mad', 'madr', 'san', 'nueva york', 'zzzz']) searchDestinations(cities, text)

  expect((performance.now() - start) / 7).toBeLessThan(100)
})
