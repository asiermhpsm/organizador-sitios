import type { Destination } from './cities'
import { countryName } from './countries'
import type { Coordinates } from './place'

/** Where the distances are measured from, when it is not where the user is. It is never saved. */
export interface Zone {
  name: string
  /** What tells it apart from others with the same name. It can be empty. */
  address: string
  location: Coordinates
}

/** Returns the zone of a city or another place that was found. */
export function toZone({ city: { name, country, location }, region }: Extract<Destination, { city: unknown }>): Zone {
  return { name, address: region ?? countryName(country), location }
}

/** Writes a zone, for example "Sol, Madrid". */
export function describeZone({ name, address }: Zone): string {
  return [name, address].filter(Boolean).join(', ')
}
