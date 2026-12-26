import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { FULL_PLACE, placeDataArbitrary, samplePlace } from '../../tests/fixtures/places'
import { INITIAL_CATEGORIES } from './category'
import type { Place } from './place'
import { writePlaceList } from './placeList'

const write = (...places: Partial<Place>[]) =>
  writePlaceList(places.map(samplePlace), INITIAL_CATEGORIES, new Date(2026, 11, 26, 12))
/** The list without its beginning: what it says about each place. */
const written = (...places: Partial<Place>[]) => write(...places).split('\n\n').slice(2).join('\n\n')

test('writes everything saved about a place, after explaining what it means', () => {
  expect(write({ ...FULL_PLACE, location: { lat: 40.41, lng: -3.7, label: 'Calle del Río 1' }, photos: ['photo'] }))
    .toBe(`Mis sitios guardados (1 sitio), a 26 de diciembre de 2026.

Cómo leer la lista:
- Estado: «Pendiente» es que aún no he ido; «Visitado», que ya he estado.
- Valoración: la mía, de 1 a 5.
- Precio: de € (barato) a €€€€ (muy caro).
- Notas: mis comentarios.
- Si falta un dato, es que no lo tengo apuntado.

1. Mercadillo del Río
Categoría: Mercadillo
Estado: Visitado
Valoración: 4 de 5
Zona o dirección: Calle del Río 1
Precio: €€
Cocina: Española
Distancia de la ruta: 9,5 km
Dificultad: Moderada
Ambiente: Exterior
Hay que reservar: No
Fechas: Del 1 de diciembre al 6 de enero, cada año
Etiquetas: navidad
Web: https://mercadillo.example/puestos
Notas: Llevar efectivo
  Ir pronto
`)
})

test('leaves out what is not known', () => {
  expect(written({ name: 'Café Luna', categoryId: 'deleted' })).toBe('1. Café Luna\nCategoría: Otros\nEstado: Pendiente\n')
})

test('numbers the places in alphabetical order', () => {
  expect(written({ name: 'Zeta' }, { name: 'Árbol' }).match(/^\d+\. .*$/gm)).toEqual(['1. Árbol', '2. Zeta'])
})

test('writes every location, with the coordinates of those without a text', () => {
  const sol = { lat: 40.4169, lng: -3.7035, label: 'Sol' }
  const unnamed = { lat: 40.41, lng: -3.7 }

  expect(written({ location: sol, moreLocations: [unnamed] })).toContain('\nUbicaciones: Sol; 40.41, -3.7')
  expect(written({ location: unnamed })).toContain('\nUbicación: 40.41, -3.7')
  expect(written({ location: sol })).not.toContain('Ubicaci')
})

test('without places, it only says so', () => {
  expect(write()).toMatch(/^Mis sitios guardados \(0 sitios\)/)
  expect(written()).toBe('')
})

test('no place is missing, whatever it has', () =>
  fc.assert(fc.property(fc.array(placeDataArbitrary), (places) => {
    const list = write(...places)
    for (const { name, tags, website } of places) {
      for (const text of [name, ...tags, website ?? '']) expect(list).toContain(text)
    }
    expect(list.match(/^Estado: /gm) ?? []).toHaveLength(places.length)
  })))
