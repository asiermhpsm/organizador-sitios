import { setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

setWorkerUrl(workerUrl)

/** The map library, ready to be used. It is large: only what is loaded when a map opens may import this. */
export { Map as MapLibre, Marker } from 'maplibre-gl'
