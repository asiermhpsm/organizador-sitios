import { setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

setWorkerUrl(workerUrl)

/** Drawings of the map service. It receives which pieces of the map are seen, and nothing about the places. */
export const styleUrl = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'bright'}`

/** Texts of the map for screen readers. */
export const MAP_TEXTS = { 'Map.Title': 'Mapa', 'AttributionControl.ToggleAttribution': 'Créditos del mapa' }

/** The map library, ready to be used. It is large: only what is loaded when a map opens may import this. */
export { Map as MapLibre, Marker } from 'maplibre-gl'
