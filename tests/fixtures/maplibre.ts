import type { Coordinates } from '../../src/domain/place'

/**
 * Invented replacement of the map library for the tests without a browser, which cannot draw.
 * One pixel is one thousandth of a degree and the map measures 400 x 600.
 */
type Point = { x: number; y: number }
type View = { center?: Coordinates | [number, number]; zoom?: number; bounds?: [number, number][] }
type Feature = { properties: { code: string } }
type Listener = (event: object) => void

/** The maps created since the last reset, and whether the next ones must fail or stay without style. */
export const maps = { created: [] as Map[], fail: false, withoutStyle: false }

/** Forgets the maps of other tests. */
export function resetMaps(): void {
  maps.created = []
  maps.fail = false
  maps.withoutStyle = false
}

export class Map {
  options: Record<string, unknown>
  center: Coordinates = { lat: 0, lng: 0 }
  zoom = 0
  styles: string[] = []
  movements: string[] = []
  rotates = { touch: true, keyboard: true }
  removed = false
  /** Last value of each property of the drawing, by layer. */
  paint: Record<string, Record<string, unknown>> = {}
  /** Last shape of the world: a globe or flat. */
  projection = ''
  /** Countries that are exactly under the finger, and those around it. */
  under: string[] = []
  around: string[] = []
  touchZoomRotate = { disableRotation: () => { this.rotates.touch = false } }
  keyboard = { disableRotation: () => { this.rotates.keyboard = false } }
  private canvas = document.createElement('canvas')
  private listeners: Record<string, Listener[]> = {}

  constructor(options: { container: HTMLElement } & View) {
    if (maps.fail) throw new Error('This device cannot draw maps')
    this.options = { ...options }
    Object.defineProperties(options.container, { clientWidth: { value: 400 }, clientHeight: { value: 600 } })
    options.container.append(this.canvas)
    this.move(options)
    maps.created.push(this)
    // As the real one, the drawing is not ready until later.
    queueMicrotask(() => { if (!this.removed && !maps.withoutStyle) this.emit('style.load') })
  }

  private move({ center, zoom, bounds }: View) {
    if (bounds) this.center = { lng: (bounds[0][0] + bounds[1][0]) / 2, lat: (bounds[0][1] + bounds[1][1]) / 2 }
    if (center) this.center = Array.isArray(center) ? { lng: center[0], lat: center[1] } : { ...center }
    if (zoom !== undefined) this.zoom = zoom
    this.emit('move')
  }

  on(name: string, listener: Listener) { (this.listeners[name] ??= []).push(listener) }

  /** Simulates something that happens in the map. */
  emit(name: string, event: object = {}) { for (const listener of this.listeners[name] ?? []) listener(event) }

  /** Simulates a gesture of the user. */
  drag(view: View) {
    this.move(view)
    this.emit('moveend', { originalEvent: new Event('touchend') })
  }

  /** Simulates a press outside the places and the countries. */
  press() { this.emit('click', { point: { x: 5, y: 5 }, originalEvent: { target: this.canvas } }) }

  /** Simulates a press on a country, or beside it. */
  pressCountry(code: string, beside = false) {
    this.under = beside ? [] : [code]
    this.around = [code]
    this.emit('click', { point: { x: 50, y: 60 }, originalEvent: { target: this.canvas } })
  }

  setPaintProperty(layer: string, property: string, value: unknown) { (this.paint[layer] ??= {})[property] = value }

  setProjection({ type }: { type: string }) { this.projection = type }

  queryRenderedFeatures(place: [number, number] | [[number, number], [number, number]]): Feature[] {
    return (Array.isArray(place[0]) ? this.around : this.under).map((code) => ({ properties: { code } }))
  }

  jumpTo(view: View) {
    this.movements.push('jump')
    this.move(view)
    this.emit('moveend')
  }

  easeTo(view: View) {
    this.movements.push('ease')
    this.move(view)
    this.emit('moveend')
  }

  getCenter() { return this.center }
  getZoom() { return this.zoom }
  getCanvas() { return this.canvas }
  getContainer() { return this.options.container as HTMLElement }
  project({ lat, lng }: Coordinates): Point {
    return { x: 200 + (lng - this.center.lng) * 1000, y: 300 - (lat - this.center.lat) * 1000 }
  }
  unproject([x, y]: [number, number]): Coordinates {
    return { lat: this.center.lat - (y - 300) / 1000, lng: this.center.lng + (x - 200) / 1000 }
  }
  setStyle(url: string) { this.styles.push(url) }
  remove() { this.removed = true }
}

export class Marker {
  private element: HTMLElement
  constructor({ element }: { element: HTMLElement }) { this.element = element }
  setLngLat([lng, lat]: [number, number]) {
    this.element.dataset.at = `${String(lat)},${String(lng)}`
    return this
  }
  addTo(map: Map) {
    map.getContainer().append(this.element)
    // As the real one, the presses also reach the map.
    this.element.onclick = (originalEvent) => { map.emit('click', { originalEvent }) }
    return this
  }
  remove() { this.element.remove() }
}

export const setWorkerUrl = () => undefined
