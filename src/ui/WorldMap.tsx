import type { ExpressionSpecification } from 'maplibre-gl'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { MapView } from '../domain/map'
import type { Coordinates } from '../domain/place'
import { countryView, type Outlines } from '../domain/worldMap'
import text from '../geo/outlines.json?raw'
import { useDarkMode } from '../platform/darkMode'
import { MapLibre } from './mapLibrary'

const OUTLINES = JSON.parse(text) as Outlines

const COLORS = {
  light: { sea: '#ffffff', land: '#dcdce1', shown: '#a3a3ac', visited: '#b3202c', before: '#e6a4a9' },
  dark: { sea: '#000000', land: '#36363b', shown: '#77777f', visited: '#d13a47', before: '#7c2a33' },
}

/** South-west and north-east corners of the world, without the empty ends. */
const WORLD: [[number, number], [number, number]] = [[-179, -56], [179, 79.5]]

/** What a large map shows until the user moves it: Europe and Africa in the middle. */
const START: MapView = { center: { lat: 30, lng: 8 }, zoom: 1 }

/** Pixels around the finger where a small country can also be pressed. */
const REACH = 10

const LAYERS = ['points', 'countries']

/** Colour of each country. The one that is shown stands out even if it has not been visited. */
const colorOf = (
  visited: string[], before: string[], country = '', colors: typeof COLORS.light,
): ExpressionSpecification => [
  'case',
  ['in', ['get', 'code'], ['literal', visited]], colors.visited,
  ['in', ['get', 'code'], ['literal', before]], colors.before,
  ['==', ['get', 'code'], country], colors.shown,
  colors.land,
]

export interface WorldMapProps {
  /** Codes of the countries drawn in red. */
  visited: string[]
  /** Codes of the countries drawn in a lighter red: those that were already visited. */
  before?: string[]
  /** Code of the country to show. Without it, the whole world is seen. */
  country?: string
  /** Points to draw. */
  cities?: Coordinates[]
  /** Where the user left the map. */
  view?: MapView
  /** Receives the country that the user presses and where the map was. Without it, the map does not move. */
  onOpen?: (code: string, view: MapView) => void
}

/** Map of the countries. It draws what is inside the app, so it needs no connection. */
export default function WorldMap({ visited, before = [], country, cities = [], view, onOpen }: WorldMapProps) {
  const dark = useDarkMode()
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibre>()
  const colors = COLORS[dark ? 'dark' : 'light']

  const createMap = useEffectEvent((element: HTMLElement) => {
    const { clientWidth: width, clientHeight: height } = element
    const place = country
      ? countryView(OUTLINES, country, { width, height })
      : onOpen ? view ?? START : { bounds: WORLD }
    const created = new MapLibre({
      container: element,
      ...place,
      minZoom: -1.5,
      maxZoom: 8,
      interactive: onOpen !== undefined,
      // Only needed for the countries that cross the 180 meridian.
      renderWorldCopies: country !== undefined,
      attributionControl: false,
      fadeDuration: 0,
      // The north is always up.
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      locale: { 'Map.Title': 'Mapa' },
      style: {
        version: 8,
        sources: {
          outlines: { type: 'geojson', data: OUTLINES },
          cities: {
            type: 'geojson',
            data: {
              type: 'FeatureCollection',
              features: cities.map(({ lat, lng }) => (
                { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lng, lat] } }
              )),
            },
          },
        },
        layers: [
          { id: 'sea', type: 'background', paint: { 'background-color': colors.sea } },
          {
            id: 'countries',
            type: 'fill',
            source: 'outlines',
            filter: ['!=', '$type', 'Point'],
            paint: { 'fill-color': colors.land },
          },
          {
            id: 'borders',
            type: 'line',
            source: 'outlines',
            filter: ['!=', '$type', 'Point'],
            paint: { 'line-color': colors.sea, 'line-width': country ? 1 : 0.5 },
          },
          {
            id: 'points',
            type: 'circle',
            source: 'outlines',
            filter: ['==', '$type', 'Point'],
            paint: {
              'circle-color': colors.land,
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 1, 4, 5],
            },
          },
          {
            id: 'cities',
            type: 'circle',
            source: 'cities',
            paint: {
              'circle-color': '#ffffff', 'circle-radius': 4, 'circle-stroke-color': '#111113', 'circle-stroke-width': 2,
            },
          },
        ],
      },
    })
    created.touchZoomRotate.disableRotation()
    created.keyboard.disableRotation()
    return created
  })

  const press = useEffectEvent((pressed: MapLibre, { x, y }: { x: number; y: number }) => {
    const near: [[number, number], [number, number]] = [[x - REACH, y - REACH], [x + REACH, y + REACH]]
    const [found] = [
      ...pressed.queryRenderedFeatures([x, y], { layers: LAYERS }),
      ...pressed.queryRenderedFeatures(near, { layers: LAYERS }),
    ]
    if (!(found as unknown)) return
    const { lat, lng } = pressed.getCenter()
    onOpen?.(String(found.properties.code), { center: { lat, lng }, zoom: pressed.getZoom() })
  })

  useEffect(() => {
    if (!container.current) return
    const created = createMap(container.current)
    created.on('click', ({ point }) => { press(created, point) })
    // The colours can only be changed once the drawing is ready.
    created.on('style.load', () => { setMap(created) })
    return () => {
      setMap(undefined)
      created.remove()
    }
  }, [dark])

  const paint = useEffectEvent((drawn: MapLibre) => {
    drawn.setPaintProperty('countries', 'fill-color', colorOf(visited, before, country, colors))
    drawn.setPaintProperty('points', 'circle-color', colorOf(visited, before, country, colors))
  })
  const codes = [visited, before].join(';')
  useEffect(() => {
    if (map) paint(map)
  }, [map, codes])

  return <div ref={container} className="world-map" />
}
