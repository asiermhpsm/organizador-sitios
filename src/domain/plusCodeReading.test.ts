import { expect, test } from 'vitest'
import { changeTown, describeProblem, describeReading, nameReading, type PlusCodeReading } from './plusCodeReading'

const SPAIN = { label: 'Madrid, España', location: { lat: 40.42, lng: -3.7 } }
const COLOMBIA = { label: 'Madrid, Colombia', location: { lat: 4.73, lng: -74.26 } }
const READING: PlusCodeReading = {
  code: 'C875+G4', location: { lat: 40.4138125, lng: -3.6921875 }, written: { name: 'Madrid' }, towns: [SPAIN, COLOMBIA], canSearch: true,
}
const USER = { lat: 40.4138125, lng: -3.7063 }

test('says what has been understood, and how far it is', () => {
  expect(describeReading(READING)).toBe('Plus Code leído: Madrid, España.')
  expect(describeReading(READING, USER)).toBe('Plus Code leído: Madrid, España, a 1,2 km de ti.')
  expect(describeReading({ ...READING, towns: [] })).toBe('Plus Code leído.')
  expect(describeReading({ ...READING, towns: [] }, USER)).toBe('Plus Code leído: a 1,2 km de ti.')
  expect(describeReading({ ...READING, towns: [], isNearUser: true }, USER))
    .toBe('Plus Code leído: a 1,2 km de ti. Si es de otra ciudad, vuelve a escribirlo con ella detrás.')
})

test('reads the code again in another town, which goes first', () => {
  const moved = changeTown(READING, COLOMBIA)

  expect(moved.towns).toEqual([COLOMBIA, SPAIN])
  expect(moved.location.lat).toBeCloseTo(4.4138125, 9)
  expect(moved.location.lng).toBeCloseTo(-74.6921875, 9)
  const back = changeTown(moved, SPAIN)
  expect(back.towns).toEqual(READING.towns)
  expect(back.location.lng).toBeCloseTo(READING.location.lng, 9)
})

const ADVICE = 'Prueba con una ciudad más grande que esté a menos de 20 km.'

test.each([
  [{ problem: 'noTown' } as const, 'Falta la ciudad. Escríbela detrás del código. Ejemplo: C875+G4 Madrid'],
  [{ problem: 'unknown', town: 'Aldea' } as const, `No encuentro «Aldea». Revisa cómo está escrito. ${ADVICE}`],
  [{ problem: 'offline', town: 'Aldea' } as const, `«Aldea» no está en la lista de la app y para buscarlo hace falta conexión. ${ADVICE}`],
  [{ problem: 'unavailable', town: 'Aldea' } as const, `«Aldea» no está en la lista de la app y el buscador no responde. ${ADVICE}`],
])('explains %j', (problem, text) => { expect(describeProblem(problem)).toBe(text) })

test('names the point of a code', () => {
  expect(nameReading(READING)).toBe('Plus Code de Madrid, España')
  expect(nameReading({ ...READING, towns: [] })).toBe('Plus Code')
})
