import type { Coordinates } from '../domain/place'
import { isComplete, locatePlusCode, type PlusCode } from '../domain/plusCode'
import type { PlusCodeProblem, PlusCodeReading } from '../domain/plusCodeReading'
import { describeTown, readCountry, readTown, townsFound, townsInList, type Town, type WrittenTown } from '../domain/town'
import { shapeAt, type Outlines } from '../domain/worldMap'
import { loadCities } from './cityList'
import { findPlaces } from './geocoder'

/** Looks for the town of a code on the Internet. Neither the code nor where the user is are sent. */
export async function searchTown(
  written: WrittenTown, near?: Coordinates,
): Promise<{ towns: Town[] } | Exclude<PlusCodeProblem, { problem: 'noTown' }>> {
  const town = describeTown(written)
  const result = await findPlaces(town, undefined, true)
  if ('problem' in result) return { problem: result.problem, town }
  const towns = townsFound(result.places, written, near)
  return towns.length > 0 ? { towns } : { problem: 'unknown', town }
}

/**
 * Works out where a Plus Code is. The Internet is only used if its town is not in the list of the app.
 * @param near Where the user is or has been, if known: it chooses between towns of the same name.
 * @param canGuess Whether a code without a town can be read near there.
 */
export async function readPlusCode(
  { code, town }: PlusCode, near: Coordinates | undefined, canGuess: boolean,
): Promise<PlusCodeReading | PlusCodeProblem> {
  if (isComplete(code)) {
    return { code, location: locatePlusCode(code), country: readCountry(town), towns: [], canSearch: false }
  }
  const ways = readTown(town)
  if (ways.length === 0) {
    return near && canGuess
      ? { code, location: locatePlusCode(code, near), towns: [], canSearch: false, isNearUser: true }
      : { problem: 'noTown' }
  }
  // Without the list, the town is looked for on the Internet.
  const cities = await loadCities().catch(() => [])
  const read = (written: WrittenTown, towns: Town[], canSearch: boolean): PlusCodeReading => (
    { code, location: locatePlusCode(code, towns[0].location), country: written.country, written, towns, canSearch }
  )
  for (const written of ways) {
    const towns = townsInList(cities, written, near)
    if (towns.length > 0) return read(written, towns, true)
  }
  const written = ways[ways.length - 1]
  const found = await searchTown(written, near)
  return 'problem' in found ? found : read(written, found.towns, false)
}

/** Returns the code of the country where a point is. Next to a border it can be the other one. */
export async function countryAt(location: Coordinates): Promise<string> {
  // It is large: it is only loaded when it is needed.
  const { default: outlines } = await import('../geo/outlines.json?raw')
  return shapeAt(JSON.parse(outlines) as Outlines, location)
}
