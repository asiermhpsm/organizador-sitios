import { expect, test } from 'vitest'
import { CONTINENT_NAMES, COUNTRIES, COUNTRY_COUNT, countryFlag, countryName, findCountry, type Continent } from './countries'

test('counts the 195 countries of the world, divided as expected', () => {
  const total = (continent: Continent) => COUNTRIES.filter((country) => country.counts && country.continent === continent).length

  expect(COUNTRY_COUNT).toBe(195)
  expect((Object.keys(CONTINENT_NAMES) as Continent[]).map((continent) => [CONTINENT_NAMES[continent], total(continent)])).toEqual([
    ['Europa', 45], ['América del Norte', 23], ['América del Sur', 12], ['Asia', 46], ['África', 54], ['Oceanía', 15],
    ['Antártida', 0],
  ])
})

test('each country is there once, with a name in Spanish', () => {
  expect(new Set(COUNTRIES.map(({ code }) => code)).size).toBe(COUNTRIES.length)
  expect(new Set(COUNTRIES.map(({ name }) => name)).size).toBe(COUNTRIES.length)
  for (const { code, name } of COUNTRIES) {
    expect(code).toMatch(/^[A-Z]{2}$/)
    // Without data, the browser returns the code.
    expect(name).not.toBe(code)
  }
  expect(COUNTRIES[0].name).toBe('Afganistán')
})

test.each([
  ['VA', 'Ciudad del Vaticano', true], ['PS', 'Palestina', true], ['CI', 'Costa de Marfil', true], ['CZ', 'Chequia', true],
  ['TW', 'Taiwán', false], ['XK', 'Kosovo', false], ['HK', 'Hong Kong', false], ['MO', 'Macao', false],
  ['FK', 'Islas Malvinas', false], ['GL', 'Groenlandia', false], ['AQ', 'Antártida', false],
])('%s is %s, and counts: %s', (code, name, counts) => {
  expect(findCountry(code)).toMatchObject({ name, counts })
  expect(countryName(code)).toBe(name)
})

test.each([['ES', '🇪🇸'], ['AZ', '🇦🇿'], ['ZA', '🇿🇦'], ['XK', '🇽🇰']])('the flag of %s is %s', (code, flag) => {
  expect(countryFlag(code)).toBe(flag)
})

test('an unknown code has no country', () => {
  expect(findCountry('XX')).toBeUndefined()
  expect(countryName('XX')).toBe('XX')
})
