import type { Coordinates } from './place'

const NUMBER = String.raw`([+-]?\d+(?:\.\d+)?)`
const PATTERN = new RegExp(String.raw`^\(?\s*${NUMBER}\s*,\s*${NUMBER}\s*\)?$`)

/** Rounds to 6 decimals, about 11 cm. Adding 0 turns -0 into 0. */
const round = (degrees: number) => Number(degrees.toFixed(6)) + 0

/** Leaves in some coordinates the precision with which they are saved. */
export function roundCoordinates({ lat, lng }: Coordinates): Coordinates {
  return { lat: round(lat), lng: round(lng) }
}

/** Reads coordinates as Google Maps copies them ("40.41, -3.70"). Returns undefined if they are not valid. */
export function parseCoordinates(text: string): Coordinates | undefined {
  const match = PATTERN.exec(text.trim())
  if (!match) return undefined
  const lat = round(Number(match[1]))
  const lng = round(Number(match[2]))
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : undefined
}

/** Writes coordinates in the format that `parseCoordinates` reads. */
export function formatCoordinates({ lat, lng }: Coordinates): string {
  return `${String(round(lat))}, ${String(round(lng))}`
}
