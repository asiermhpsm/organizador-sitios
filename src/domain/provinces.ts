import { sortByName } from './place'
import type { Mark } from './trip'

/** Province of Spain. */
export interface Province {
  /** Code of ISO 3166-2, such as `ES-M`. It is saved in the phone. */
  code: string
  name: string
}

/** Autonomous community, with its provinces. */
export interface Community {
  name: string
  provinces: Province[]
  /** Whether it is one of the 17, and not Ceuta and Melilla. */
  counts: boolean
}

/** The communities by name, with the code of each province without `ES-`. */
const NAMES: Record<string, Record<string, string>> = {
  Andalucía: {
    AL: 'Almería', CA: 'Cádiz', CO: 'Córdoba', GR: 'Granada', H: 'Huelva', J: 'Jaén', MA: 'Málaga', SE: 'Sevilla',
  },
  Aragón: { HU: 'Huesca', TE: 'Teruel', Z: 'Zaragoza' },
  Asturias: { O: 'Asturias' },
  Canarias: { GC: 'Las Palmas', TF: 'Santa Cruz de Tenerife' },
  Cantabria: { S: 'Cantabria' },
  'Castilla y León': {
    AV: 'Ávila', BU: 'Burgos', LE: 'León', P: 'Palencia', SA: 'Salamanca', SG: 'Segovia', SO: 'Soria', VA: 'Valladolid',
    ZA: 'Zamora',
  },
  'Castilla-La Mancha': { AB: 'Albacete', CR: 'Ciudad Real', CU: 'Cuenca', GU: 'Guadalajara', TO: 'Toledo' },
  Cataluña: { B: 'Barcelona', GI: 'Girona', L: 'Lleida', T: 'Tarragona' },
  'Comunidad Valenciana': { A: 'Alicante', CS: 'Castellón', V: 'Valencia' },
  Extremadura: { BA: 'Badajoz', CC: 'Cáceres' },
  Galicia: { C: 'La Coruña', LU: 'Lugo', OR: 'Ourense', PO: 'Pontevedra' },
  'Islas Baleares': { PM: 'Islas Baleares' },
  'La Rioja': { LO: 'La Rioja' },
  Madrid: { M: 'Madrid' },
  Murcia: { MU: 'Murcia' },
  Navarra: { NA: 'Navarra' },
  'País Vasco': { VI: 'Álava', SS: 'Guipúzcoa', BI: 'Vizcaya' },
  'Ciudades autónomas': { CE: 'Ceuta', ML: 'Melilla' },
}

/** The 17 communities by name and, at the end, the two cities that are not in any of them. */
export const COMMUNITIES: Community[] = Object.entries(NAMES).map(([name, provinces]) => ({
  name,
  provinces: sortByName(Object.entries(provinces).map(([code, province]) => ({ code: `ES-${code}`, name: province }))),
  counts: !('CE' in provinces),
}))

const codes = new Set(COMMUNITIES.flatMap(({ provinces }) => provinces.map(({ code }) => code)))

/** Says whether this is the code of a province of Spain, Ceuta or Melilla. */
export function isProvince(code: string): boolean {
  return codes.has(code)
}

/** Returns the codes of the provinces marked by hand. */
export function markedProvinces(marks: Mark[]): string[] {
  return marks.filter(({ id, state }) => state === 'visited' && isProvince(id)).map(({ id }) => id)
}
