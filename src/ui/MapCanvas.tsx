import { Map as MapLibre, Marker, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Category } from '../domain/category'
import { countSpots } from '../domain/describe'
import {
  groupingZoom, groupPlaces, initialView, isNear, MAX_ZOOM, viewToSeparate, type LocatedPlace, type MapView,
  type PlaceGroup,
} from '../domain/map'
import type { Coordinates } from '../domain/place'
import { describeSpot, isIdea } from '../domain/spot'
import { useDarkMode } from '../platform/darkMode'
import { Icon, ICONS } from './Icon'
import { SpotIcon } from './SpotIcon'

setWorkerUrl(workerUrl)

/** Drawings of the map service. It receives which pieces of the map are seen, and nothing about the places. */
const styleUrl = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'bright'}`

const PROBLEMS = {
  offline: 'Sin conexión: el mapa no se puede cargar, pero tus sitios sí salen.',
  unavailable: 'El mapa no responde ahora, pero tus sitios sí salen.',
}

/** Pixels at the bottom of the map that the card of a place covers. */
const CARD_SPACE = 150

/** The button to centre comes at least this close: the neighbourhood of the user. */
const CENTER_ZOOM = 14

/** Screens around the centre where the places are drawn, so that a long list does not slow the map down. */
const DRAWN_SCREENS = 1.5

/** Screens that the map moves before drawing the places of the new area. They are still out of sight. */
const REDRAW_SCREENS = 0.5

const sizeOf = ({ clientWidth, clientHeight }: HTMLElement) => ({ width: clientWidth, height: clientHeight })

/** Name of a circle for screen readers. */
function describeGroup({ places }: PlaceGroup, categories: Category[]): string {
  if (places.length === 1) {
    const { kind, state } = describeSpot(places[0], categories)
    return `${places[0].name}, ${kind}, ${state.toLowerCase()}`
  }
  const ideas = places.filter(isIdea).length
  const count = countSpots(places.length - ideas, ideas)
  return `${count} ${ideas === places.length ? 'juntas' : 'juntos'}`
}

/** Puts something in a point of the map. */
function OnMap({ map, at: { lat, lng }, children }: {
  map: MapLibre
  at: Coordinates
  children: ReactNode
}) {
  const [element] = useState(() => document.createElement('div'))

  useEffect(() => {
    const marker = new Marker({ element }).setLngLat([lng, lat]).addTo(map)
    return () => { marker.remove() }
  }, [map, element, lat, lng])

  return createPortal(children, element)
}

interface MapCanvasProps {
  places: LocatedPlace[]
  categories: Category[]
  /** Where the user is, if known. */
  position?: Coordinates
  /** Where the user left the map. Until they move it, it shows them and their nearest places. */
  view?: MapView
  onViewChange: (view: MapView) => void
  /** Places whose card is open. */
  selected: string[]
  onSelect: (ids: string[]) => void
  /** What goes over the bottom of the map. */
  children: ReactNode
}

/** The map with a circle for each place. The only part of the app that uses the map library. */
export default function MapCanvas(props: MapCanvasProps) {
  const { places, categories, position, view, onViewChange, selected, onSelect, children } = props
  const dark = useDarkMode()
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibre>()
  // Area whose places are drawn. It changes in steps, not in each movement.
  const [area, setArea] = useState<MapView>()
  const [problem, setProblem] = useState<keyof typeof PROBLEMS>()

  const createMap = useEffectEvent((element: HTMLElement) => {
    const created = new MapLibre({
      container: element,
      ...(view ?? initialView(places, position, sizeOf(element))),
      maxZoom: MAX_ZOOM,
      attributionControl: { compact: true },
      // The north is always up.
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      locale: { 'Map.Title': 'Mapa', 'AttributionControl.ToggleAttribution': 'Créditos del mapa' },
    })
    created.touchZoomRotate.disableRotation()
    created.keyboard.disableRotation()
    return created
  })

  const saveView = useEffectEvent((moved: MapLibre) => {
    const { lat, lng } = moved.getCenter()
    onViewChange({ center: { lat, lng }, zoom: moved.getZoom() })
  })
  const closeCard = useEffectEvent(() => { onSelect([]) })

  useEffect(() => {
    if (!container.current) return
    const created = createMap(container.current)
    const updateArea = () => {
      const zoom = groupingZoom(created.getZoom())
      const { lat, lng } = created.getCenter()
      const center = { lat, lng }
      setArea((drawn) => drawn?.zoom === zoom && isNear(center, drawn, sizeOf(created.getContainer()), REDRAW_SCREENS)
        ? drawn
        : { center, zoom })
    }
    updateArea()
    created.on('move', updateArea)
    // Only the movements of the user have an original event.
    created.on('moveend', ({ originalEvent }) => { if (originalEvent) saveView(created) })
    created.on('click', ({ originalEvent }) => { if (originalEvent.target === created.getCanvas()) closeCard() })
    created.on('error', () => { setProblem(navigator.onLine ? 'unavailable' : 'offline') })
    // Without connection some pieces can still arrive from the memory of the browser.
    created.on('sourcedata', ({ tile }) => { if (tile && navigator.onLine) setProblem(undefined) })
    setMap(created)
    return () => { created.remove() }
  }, [])

  useEffect(() => {
    if (!map) return
    const load = () => {
      setProblem(undefined)
      map.setStyle(styleUrl(dark), { diff: false })
    }
    load()
    addEventListener('online', load)
    return () => { removeEventListener('online', load) }
  }, [map, dark])

  const followUser = useEffectEvent((drawn: MapLibre) => {
    if (!view) drawn.jumpTo(initialView(places, position, sizeOf(drawn.getContainer())))
  })
  useEffect(() => {
    if (map) followUser(map)
  }, [map, position])

  const goTo = (drawn: MapLibre, next: MapView) => {
    drawn.easeTo(next)
    onViewChange(next)
  }

  const select = (drawn: MapLibre, { places: grouped, center }: PlaceGroup) => {
    const { width, height } = sizeOf(drawn.getContainer())
    const closer = grouped.length > 1 && viewToSeparate(grouped, { width, height })
    if (closer) {
      onSelect([])
      goTo(drawn, closer)
      return
    }
    onSelect(grouped.map(({ id }) => id))
    const covered = Math.max(0, drawn.project(center).y - (height - CARD_SPACE))
    const { lat, lng } = drawn.unproject([width / 2, height / 2 + covered])
    goTo(drawn, { center: { lat, lng }, zoom: drawn.getZoom() })
  }

  return (
    <>
      {problem && <p className="map-notice">{PROBLEMS[problem]}</p>}
      <div className="map">
        <div ref={container} className="map-drawing" />
        {map && area && (
          <>
            {groupPlaces(places, area.zoom).map((group) => {
              if (!isNear(group.center, area, sizeOf(map.getContainer()), DRAWN_SCREENS)) return undefined
              const [first] = group.places
              const chosen = group.places.length === selected.length
                && group.places.every(({ id }) => selected.includes(id))
              return (
                <OnMap key={first.id} map={map} at={group.center}>
                  <button
                    type="button"
                    className={group.places.every((place) => describeSpot(place, categories).done) ? 'pin' : 'pin pending'}
                    aria-label={describeGroup(group, categories)}
                    aria-pressed={chosen}
                    onClick={() => { select(map, group) }}
                  >
                    <span>
                      {group.places.length === 1
                        ? <SpotIcon spot={first} categories={categories} />
                        : group.places.length}
                    </span>
                  </button>
                </OnMap>
              )
            })}
            {position && (
              <OnMap map={map} at={position}>
                <span className="user-dot" role="img" aria-label="Tu ubicación" />
              </OnMap>
            )}
          </>
        )}
        <div className="map-bottom">
          {map && position && (
            <button
              type="button"
              className="center-button"
              aria-label="Centrar en mi ubicación"
              onClick={() => { goTo(map, { center: position, zoom: Math.max(CENTER_ZOOM, map.getZoom()) }) }}
            >
              <Icon path={ICONS.locate} />
            </button>
          )}
          {children}
        </div>
      </div>
    </>
  )
}
