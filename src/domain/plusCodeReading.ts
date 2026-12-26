import { distanceBetween, formatDistance } from './distance'
import type { Coordinates } from './place'
import { locatePlusCode } from './plusCode'
import type { Town, WrittenTown } from './town'

/** What has been understood of a Plus Code. */
export interface PlusCodeReading {
  code: string
  location: Coordinates
  /** Code of its country, if it was written. */
  country?: string
  /** Its town as it was written. Absent if it was not needed. */
  written?: WrittenTown
  /** Towns that can be the written one, with the one that was used first. */
  towns: Town[]
  /** Whether there can be more on the Internet: these come from the list of the app. */
  canSearch: boolean
  /** Whether it did not say its town and was read near the user. */
  isNearUser?: true
}

/**
 * Why a code cannot be read. `noTown`: it is not written, and it is needed. `unknown`: it does not exist. The others:
 * it is not in the list of the app, and it could not be looked for on the Internet.
 */
export type PlusCodeProblem = { problem: 'noTown' } | { problem: 'unknown' | 'offline' | 'unavailable'; town: string }

/** What to do if a code was read near the user and it is from somewhere else. */
export const NEAR_USER_ADVICE = 'Si es de otra ciudad, vuelve a escribirlo con ella detrás.'

/** Reads the code again with another of its towns. */
export function changeTown(reading: PlusCodeReading, town: Town): PlusCodeReading {
  return {
    ...reading,
    location: locatePlusCode(reading.code, town.location),
    towns: [town, ...reading.towns.filter((other) => other !== town)],
  }
}

/** Names the point of a code, for example "Plus Code de Madrid, España". */
export function nameReading({ towns }: PlusCodeReading): string {
  return ['Plus Code', towns.at(0)?.label].filter(Boolean).join(' de ')
}

/** Explains what has been understood, so that a mistake can be seen before saving. */
export function describeReading({ location, towns, isNearUser }: PlusCodeReading, user?: Coordinates): string {
  const distance = user && `a ${formatDistance(distanceBetween(user, location))} de ti`
  const where = [towns.at(0)?.label, distance].filter(Boolean).join(', ')
  return [
    where ? `Plus Code leído: ${where}.` : 'Plus Code leído.',
    isNearUser && NEAR_USER_ADVICE,
  ].filter(Boolean).join(' ')
}

/** Explains why a code cannot be read and what to do. */
export function describeProblem(problem: PlusCodeProblem): string {
  if (problem.problem === 'noTown') return 'Falta la ciudad. Escríbela detrás del código. Ejemplo: C875+G4 Madrid'
  // The code is the same for all the towns around it.
  const advice = 'Prueba con una ciudad más grande que esté a menos de 20 km.'
  if (problem.problem === 'unknown') return `No encuentro «${problem.town}». Revisa cómo está escrito. ${advice}`
  const reason = problem.problem === 'offline' ? 'para buscarlo hace falta conexión' : 'el buscador no responde'
  return `«${problem.town}» no está en la lista de la app y ${reason}. ${advice}`
}
