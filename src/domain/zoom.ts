import type { Size } from './photo'

/** Position in pixels from the centre of the screen area where a photo is seen. */
export interface Point {
  x: number
  y: number
}

/** How a photo is seen: how many times larger, and how far its centre is from the centre of the area. */
export interface Zoom extends Point {
  scale: number
}

/** Where the fingers are: their centre and how far apart. With only one, the distance is 0. */
export interface Fingers extends Point {
  distance: number
}

/** The whole photo. */
export const NO_ZOOM: Zoom = { scale: 1, x: 0, y: 0 }
const MAX_SCALE = 4

/** Returns the size of a whole photo inside an area. */
export function fitInside(photo: Size, area: Size): Size {
  const scale = Math.min(area.width / photo.width, area.height / photo.height)
  return { width: photo.width * scale, height: photo.height * scale }
}

/** Summarises where one or two fingers are. */
export function readFingers([first, second = first]: Point[]): Fingers {
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    distance: Math.hypot(first.x - second.x, first.y - second.y),
  }
}

const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value))

/**
 * Follows the fingers: what was under them stays under them. The photo is never seen smaller than whole,
 * and it stops at its edges, so that it cannot be lost.
 * @param photo Size of the whole photo on the screen.
 */
export function moveZoom(zoom: Zoom, from: Fingers, to: Fingers, photo: Size, area: Size): Zoom {
  const growth = from.distance > 0 && to.distance > 0 ? to.distance / from.distance : 1
  const scale = Math.min(MAX_SCALE, Math.max(1, zoom.scale * growth))
  const follow = (start: number, end: number, centre: number, side: number, room: number) =>
    clamp(end - (start - centre) * (scale / zoom.scale), Math.max(0, (side * scale - room) / 2))
  return {
    scale,
    x: follow(from.x, to.x, zoom.x, photo.width, area.width),
    y: follow(from.y, to.y, zoom.y, photo.height, area.height),
  }
}
