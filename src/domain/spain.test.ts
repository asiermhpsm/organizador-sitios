import { expect, test } from 'vitest'
import { GRANADA, ROME, sampleTrip } from '../../tests/fixtures/trips'
import citiesText from '../geo/cities.txt?raw'
import outlinesText from '../geo/provinces.json?raw'
import { parseCities } from './cities'
import { COMMUNITIES } from './provinces'
import { drawProvinces, provinceAt, provincesOfTrips, SPAIN_SIZE, summarizeSpain } from './spain'
import type { City, Mark } from './trip'
import type { Outlines } from './worldMap'

const mark = (id: string, state: Mark['state'] = 'visited'): Mark => ({ id, state, updatedAt: 1 })
/** Town found on the Internet, which does not say its province. */
const town = (name: string, lat: number, lng: number): City => ({ name, country: 'ES', location: { lat, lng } })

test('every province is drawn once, with closed outlines', () => {
  const { features } = JSON.parse(outlinesText) as Outlines
  const codes = COMMUNITIES.flatMap(({ provinces }) => provinces.map(({ code }) => code))

  expect(features.map(({ properties }) => properties.code).sort()).toEqual([...codes].sort())
  for (const { geometry } of features) {
    const rings = geometry.type === 'Point' ? [] : geometry.coordinates.flat()
    expect(rings.length).toBeGreaterThan(0)
    expect(rings.filter((ring) => ring.length < 4 || String(ring[0]) !== String(ring.at(-1)))).toEqual([])
  }
})

test('every Spanish city of the list falls inside the outline of its province', () => {
  const cities = parseCities(citiesText).map(({ city }) => city).filter(({ country }) => country === 'ES')

  expect(cities.length).toBeGreaterThan(500)
  expect(cities.filter(({ province, location }) => provinceAt(location) !== province).map(({ name }) => name)).toEqual([])
})

test('every province has the name of its capital, or is the one where its capital is', () => {
  const others: Record<string, string> = {
    Asturias: 'Oviedo', Cantabria: 'Santander', Castellón: 'Castellón de la Plana', Guipúzcoa: 'San Sebastián',
    'Islas Baleares': 'Palma de Mallorca', 'La Rioja': 'Logroño', 'Las Palmas': 'Las Palmas de Gran Canaria',
    Navarra: 'Pamplona', Vizcaya: 'Bilbao', Álava: 'Vitoria',
  }
  const capitals = new Map(parseCities(citiesText).map(({ city }) => city)
    .filter(({ country }) => country === 'ES').map(({ name, province }) => [name, province]))

  for (const { code, name } of COMMUNITIES.flatMap(({ provinces }) => provinces)) {
    expect([name, capitals.get(others[name] ?? name)]).toEqual([name, code])
  }
})

test.each([
  ['Cadaqués', 42.29, 3.28, 'ES-GI'], ['Bakio', 43.43, -2.81, 'ES-BI'], ['Cudillero', 43.56, -6.15, 'ES-O'],
  ['Albarracín', 40.41, -1.44, 'ES-TE'], ['Teguise', 29.06, -13.56, 'ES-GC'], ['Valverde', 27.81, -17.92, 'ES-TF'],
  // Surrounded by other provinces: Treviño, by Álava; and Ademuz, between Teruel and Cuenca.
  ['Treviño', 42.73, -2.75, 'ES-BU'], ['Ademuz', 40.06, -1.29, 'ES-V'],
  // In the sea, some kilometres from the coast.
  ['the sea of Valencia', 39.45, -0.2, 'ES-V'], ['the sea of Mallorca', 39.9, 2.6, 'ES-PM'],
  // In degrees Tarragona is nearer, but at this latitude a degree to the east is shorter than one to the north.
  ['the sea between Castellón and Tarragona', 40.3, 0.7, 'ES-CS'],
])('finds the province of %s', (_name, lat, lng, code) => {
  expect(provinceAt({ lat, lng })).toBe(code)
})

test('the trips give the province of their Spanish cities, also of those that do not say it', () => {
  const trips = [
    sampleTrip({ cities: [GRANADA, ROME] }), sampleTrip({ cities: [GRANADA, town('Bakio', 43.43, -2.81)] }), sampleTrip({ countries: ['ES'] }),
  ]

  expect([...provincesOfTrips(trips)]).toEqual(['ES-GR', 'ES-BI'])
})

test('a place that is not a town also gives its province', () => {
  const peak: City = { name: 'Pico Inventado', kind: 'place', country: 'ES', location: { lat: 37.05, lng: -3.31 } }

  expect(provincesOfTrips([sampleTrip({ cities: [peak] })])).toEqual(new Set(['ES-GR']))
})

test('counts the provinces and their communities once, without Ceuta nor Melilla', () => {
  const trips = [sampleTrip({ cities: [GRANADA] })]
  const marks = [mark('ES-GR'), mark('ES-MA'), mark('ES-M'), mark('ES-CE'), mark('ES-B', 'wanted'), mark('ES')]

  expect(summarizeSpain(trips, marks)).toEqual({
    visited: new Set(['ES-GR', 'ES-MA', 'ES-M', 'ES-CE']), provinces: 3, communities: 2,
  })
  expect(summarizeSpain([], [])).toEqual({ visited: new Set(), provinces: 0, communities: 0 })
  expect(summarizeSpain([], COMMUNITIES.flatMap(({ provinces }) => provinces.map(({ code }) => mark(code)))))
    .toMatchObject({ provinces: 50, communities: 17 })
})

/** Edges of what is drawn for each province. */
const drawnBoxes = () => new Map(drawProvinces().map(({ code, path }) => {
  const numbers = [...path.matchAll(/-?[\d.]+/g)].map(Number)
  const [xs, ys] = [numbers.filter((_, i) => i % 2 === 0), numbers.filter((_, i) => i % 2 === 1)]
  return [code, { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }]
}))

test('the drawing keeps the proportions of Spain and fills its box', () => {
  const madrid = drawnBoxes().get('ES-M') ?? { left: NaN, right: NaN, top: NaN, bottom: NaN }

  // The province is a little taller than wide, and is near the middle.
  expect((madrid.right - madrid.left) / (madrid.bottom - madrid.top)).toBeCloseTo(0.9, 1)
  expect((madrid.left + madrid.right) / 2 / SPAIN_SIZE.width).toBeCloseTo(0.53, 1)
  expect((madrid.top + madrid.bottom) / 2 / SPAIN_SIZE.height).toBeCloseTo(0.4, 1)
  expect(SPAIN_SIZE.width / SPAIN_SIZE.height).toBeCloseTo(1.48, 1)
})

test('the whole map fits in its size, with the Canary Islands beside the rest and not over it', () => {
  const boxes = drawnBoxes()
  const edge = (side: 'left' | 'right' | 'top' | 'bottom', codes: string[]) => codes.map((code) => boxes.get(code)?.[side] ?? NaN)
  const all = [...boxes.keys()]
  const islands = ['ES-GC', 'ES-TF']

  expect(boxes.size).toBe(52)
  expect(Math.min(...edge('left', all), ...edge('top', all))).toBeGreaterThanOrEqual(0)
  expect(Math.max(...edge('right', all))).toBeLessThanOrEqual(SPAIN_SIZE.width)
  expect(Math.max(...edge('bottom', all))).toBeLessThanOrEqual(SPAIN_SIZE.height)
  // The nearest coast is that of Cádiz.
  expect(Math.max(...edge('right', islands))).toBeLessThan(Math.min(...edge('left', ['ES-CA', 'ES-H'])))
  expect(Math.min(...edge('top', islands))).toBeGreaterThan(Math.max(...edge('top', ['ES-H'])))
})
