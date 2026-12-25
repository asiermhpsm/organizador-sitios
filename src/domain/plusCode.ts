import type { Coordinates } from './place'

/** Digits of the system, in base 20. */
const DIGITS = '23456789CFGHJMPQRVWX'

/** A complete code has 8 digits before the plus sign, and one that depends on its town, the last 4 of them. */
const WRITTEN = new RegExp(String.raw`^((?:[${DIGITS}]{4}){1,2}\+[${DIGITS}]{2,7})(?:[\s,]+(.*))?$`, 'is')

/** Digits before the plus sign in a complete code. */
const COMPLETE = 8

/** Plus Code as Google Maps shows it, for example "C875+G4 Madrid". */
export interface PlusCode {
  code: string
  /** What goes after it, which can be empty. */
  town: string
}

/** Reads a text as a Plus Code. Undefined if it is not one. */
export function parsePlusCode(text: string): PlusCode | undefined {
  const [, digits, town = ''] = WRITTEN.exec(text.trim()) ?? []
  if (!digits) return undefined
  const code = digits.toUpperCase()
  // The first two digits of a complete one can write places that do not exist: over the pole or the end of the map.
  if (isComplete(code) && (DIGITS.indexOf(code[0]) >= 9 || DIGITS.indexOf(code[1]) >= 18)) return undefined
  return { code, town }
}

/** Says whether a code can be read alone, without knowing the town. */
export function isComplete(code: string): boolean {
  return code.indexOf('+') === COMPLETE
}

/** Returns the centre of the area of a complete code. */
function decode(code: string): Coordinates {
  // The zeros only fill the codes of large areas.
  const digits = Array.from(code.replace(/[+0]/g, ''), (digit) => DIGITS.indexOf(digit))
  let [lat, lng, height, width] = [-90, -180, 400, 400]
  // The first ten go in pairs, one for the latitude and one for the longitude.
  for (let i = 0; i < Math.min(digits.length, 10); i += 2) {
    height /= 20
    width /= 20
    lat += digits[i] * height
    lng += digits[i + 1] * width
  }
  // Each of the others, up to 15, chooses a cell among 5 rows and 4 columns.
  for (const digit of digits.slice(10, 15)) {
    height /= 5
    width /= 4
    lat += Math.floor(digit / 4) * height
    lng += (digit % 4) * width
  }
  return { lat: lat + height / 2, lng: lng + width / 2 }
}

/** Returns the location of a code. If it is not complete, the nearest one to `near` that ends in the same way. */
export function locatePlusCode(code: string, near: Coordinates = { lat: 0, lng: 0 }): Coordinates {
  const missing = COMPLETE - code.indexOf('+')
  if (missing === 0) return decode(code)

  const [north, east] = [Math.min(near.lat + 90, 179.999), near.lng + 180]
  let start = ''
  for (let size = 20; start.length < missing; size /= 20) {
    start += DIGITS[Math.floor(north / size) % 20] + DIGITS[Math.floor(east / size) % 20]
  }
  const point = decode(start + code)

  // The same ending is repeated every so many degrees: the one of the next area can be nearer.
  const step = 20 ** (2 - missing / 2)
  const closest = (value: number, wanted: number) => value - Math.round((value - wanted) / step) * step
  const lat = closest(point.lat, near.lat)
  const lng = closest(point.lng, near.lng)
  return {
    lat: Math.abs(lat) < 90 ? lat : point.lat,
    lng: lng >= 180 ? lng - 360 : lng < -180 ? lng + 360 : lng,
  }
}
