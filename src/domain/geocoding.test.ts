import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { ALFIL, ALFIL_FAR, photonAnswer } from '../../tests/fixtures/photon'
import { parseSearchResults, searchUrl } from './geocoding'

const sent = (...input: Parameters<typeof searchUrl>) => Object.fromEntries(new URL(searchUrl(...input)).searchParams)

test('asks the service only for the text when the position is unknown', () => {
  expect(searchUrl('Bar')).toBe('https://photon.komoot.io/api/?q=Bar&limit=10&lang=default')
})

test('sends any character of the text, without the spaces around it', () => {
  expect(sent('  Café & Té 100% #1 = ¿+?  ').q).toBe('Café & Té 100% #1 = ¿+?')
})

test.each([
  [40.41677541, -3.70379021, '40.4', '-3.7'],
  [40.45, -3.76, '40.5', '-3.8'],
  [0.04, -0.04, '0', '0'],
  [89.99, 179.99, '90', '180'],
  [-89.99, -179.99, '-90', '-180'],
])('sends the zone of %d, %d', (lat, lng, zoneLat, zoneLng) => {
  expect(sent('Bar', { lat, lng })).toEqual({ q: 'Bar', limit: '10', lang: 'default', lat: zoneLat, lon: zoneLng })
})

test('never sends more than one decimal of the position, nor a place that does not exist', () => {
  const degrees = (limit: number) => fc.double({ min: -limit, max: limit, noNaN: true })
  return fc.assert(fc.property(fc.string(), degrees(90), degrees(180), (text, lat, lng) => {
    const zone = sent(text, { lat, lng })
    expect(Object.keys(zone)).toEqual(['q', 'limit', 'lang', 'lat', 'lon'])
    for (const [value, exact, limit] of [[zone.lat, lat, 90], [zone.lon, lng, 180]] as const) {
      expect(value).toMatch(/^-?\d+(\.\d)?$/)
      expect(Math.abs(Number(value))).toBeLessThanOrEqual(limit)
      expect(Math.abs(Number(value) - exact)).toBeLessThanOrEqual(0.0500001)
    }
  }))
})

test('reads the places in the order of the service', () => {
  expect(parseSearchResults(photonAnswer(ALFIL, ALFIL_FAR))).toEqual([
    {
      name: 'Café Alfil', address: 'Calle Inventada 3, Madrid, España', location: { lat: 40.4100001, lng: -3.70000004 },
      country: 'ES',
    },
    { name: 'Café Alfil', address: 'Andalucía, España', location: { lat: 37.2, lng: -3.6 }, country: 'ES' },
  ])
})

const AT = { lat: 1, lng: 2 }

test.each([
  ['a building without name', { street: 'Calle Inventada', housenumber: '3', city: 'Madrid' }, 'Calle Inventada 3', 'Madrid'],
  ['a blank name', { name: '  ', street: 'Calle Inventada' }, 'Calle Inventada', ''],
  ['a street without number', { name: 'Bar', street: 'Calle Inventada' }, 'Bar', 'Calle Inventada'],
  ['spaces around', { name: ' Bar ', city: ' Madrid ' }, 'Bar', 'Madrid'],
  ['a name repeated in the address', { name: 'España', country: 'España' }, 'España', ''],
  ['fields that are not text', { name: 'Bar', city: 5, country: null, street: {} }, 'Bar', ''],
])('describes %s', (_case, properties, name, address) => {
  expect(parseSearchResults(photonAnswer({ ...properties, ...AT }))).toEqual([{ name, address, location: AT, country: 'ES' }])
})

test('asks only for towns, in the same way', () => {
  expect(sent('Vic', undefined, true)).toEqual({ q: 'Vic', limit: '10', lang: 'default', osm_tag: 'place' })
  expect(sent('Vic', { lat: 41.93, lng: 2.25 }, false)).not.toHaveProperty('osm_tag')
})

test.each([
  ['es', { country: 'ES' }], [' fr ', { country: 'FR' }], ['', {}], [undefined, {}], [34, {}],
])('reads the country %s', (countrycode, expected) => {
  expect(parseSearchResults(photonAnswer({ name: 'Bar', countrycode, ...AT })))
    .toStrictEqual([{ name: 'Bar', address: '', location: AT, ...expected }])
})

const tagOf = ({ osm_key, osm_value }: { osm_key?: string; osm_value?: string }) => (
  osm_key ? { tag: `${osm_key} ${String(osm_value)}` } : {}
)

test.each([
  [{ type: 'city', osm_key: 'boundary', osm_value: 'administrative' }, true],
  [{ type: 'city', osm_key: 'place', osm_value: 'village' }, true],
  [{ type: 'district', osm_key: 'place', osm_value: 'hamlet' }, true],
  [{ osm_key: 'place', osm_value: 'town' }, true],
  [{ type: 'other', osm_key: 'natural', osm_value: 'peak' }, false],
  [{ type: 'other', osm_key: 'waterway', osm_value: 'waterfall' }, false],
  [{ type: 'other', osm_key: 'place', osm_value: 'island' }, false],
  [{ type: 'house', osm_key: 'amenity', osm_value: 'village' }, false],
  [{}, false],
])('tells a town from another place: %j', (properties, isTown) => {
  expect(parseSearchResults(photonAnswer({ name: 'Bar', ...properties, ...AT })))
    .toStrictEqual([{ name: 'Bar', address: '', location: AT, country: 'ES', ...(isTown && { isTown: true }), ...tagOf(properties) }])
})

test('accepts the limits of the coordinates', () => {
  const corners = [{ lat: 90, lng: 180 }, { lat: -90, lng: -180 }]
  const places = parseSearchResults(photonAnswer(...corners.map((corner) => ({ name: 'Polo', ...corner }))))
  expect(places?.map(({ location }) => location)).toEqual(corners)
})

const feature = (coordinates: unknown) => ({ properties: { name: 'Bar' }, geometry: { coordinates } })

test.each([
  ['nothing', null],
  ['text', 'Bar'],
  ['no properties', { geometry: { coordinates: [2, 1] } }],
  ['no name nor street', { properties: { housenumber: 3, city: 'Madrid' }, geometry: { coordinates: [2, 1] } }],
  ['no geometry', { properties: { name: 'Bar' } }],
  ['empty geometry', { properties: { name: 'Bar' }, geometry: null }],
  ['coordinates that are not a list', feature('2, 1')],
  ['one coordinate', feature([2])],
  ['latitude as text', feature([2, '1'])],
  ['longitude as text', feature(['2', 1])],
  ['too much latitude', feature([2, 90.1])],
  ['too little latitude', feature([2, -90.1])],
  ['too much longitude', feature([180.1, 1])],
  ['too little longitude', feature([-180.1, 1])],
])('leaves out a result with %s and keeps the others', (_case, wrong) => {
  const good = feature([2, 1])
  expect(parseSearchResults({ features: [wrong, good] })).toEqual([{ name: 'Bar', address: '', location: AT }])
})

test('tells "no results" from something that is not an answer', () => {
  expect(parseSearchResults({ features: [] })).toEqual([])
  for (const answer of [undefined, null, 'error', 5, [], {}, { features: null }, { features: {} }, { message: 'x' }]) {
    expect(parseSearchResults(answer)).toBeUndefined()
  }
})

test('no answer breaks the app, however strange', () => {
  const odd = fc.anything()
  const oddFeature = fc.record(
    {
      properties: fc.oneof(odd, fc.record({ name: odd, street: odd, housenumber: odd, city: odd, country: odd })),
      geometry: fc.oneof(odd, fc.record({ coordinates: fc.oneof(odd, fc.array(fc.oneof(odd, fc.double()))) })),
    },
    { requiredKeys: [] },
  )
  const answers = fc.oneof(odd, fc.record({ features: fc.oneof(odd, fc.array(fc.oneof(odd, oddFeature))) }))
  return fc.assert(fc.property(answers, (answer) => {
    for (const { name, address, location: { lat, lng } } of parseSearchResults(answer) ?? []) {
      expect(name.trim()).not.toBe('')
      expect(typeof address).toBe('string')
      expect(Math.abs(lat)).toBeLessThanOrEqual(90)
      expect(Math.abs(lng)).toBeLessThanOrEqual(180)
    }
  }))
})
