import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Coordinates } from '../domain/place'
import { useDarkMode } from '../platform/darkMode'
import { Icon, ICONS } from './Icon'
import { MAP_TEXTS, MapLibre, styleUrl } from './mapLibrary'
import { OnMap } from './OnMap'

/** Close enough to recognise the street. */
const STREET_ZOOM = 15

/** Pixels around the points when there are several. The credits of the map are at the bottom. */
const MARGINS = { top: 26, right: 34, bottom: 50, left: 34 }

interface PointsMapProps {
  points: Coordinates[]
  /** Nothing can be drawn. */
  onFail: () => void
}

/** A small map that does not move, to check where some points are. The points cannot change. */
export default function PointsMap({ points, onFail }: PointsMapProps) {
  const dark = useDarkMode()
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibre>()
  const createMap = useEffectEvent((element: HTMLElement) => {
    const [lats, lngs] = [points.map(({ lat }) => lat), points.map(({ lng }) => lng)]
    return new MapLibre({
      container: element,
      bounds: [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
      fitBoundsOptions: { padding: MARGINS, maxZoom: STREET_ZOOM },
      interactive: false,
      attributionControl: { compact: true },
      locale: MAP_TEXTS,
    })
  })
  const fail = useEffectEvent(onFail)

  useEffect(() => {
    if (!container.current) return
    const created = createMap(container.current)
    let [hasStyle, hasPieces] = [false, false]
    created.on('style.load', () => { hasStyle = true })
    created.on('sourcedata', ({ tile }) => { if (tile) hasPieces = true })
    // Without the style there is nothing more to wait for. A piece that fails is not important if others arrive.
    created.on('error', () => { if (!hasStyle) fail() })
    created.on('idle', () => { if (!hasPieces) fail() })
    setMap(created)
    return () => { created.remove() }
  }, [])

  useEffect(() => { map?.setStyle(styleUrl(dark), { diff: false }) }, [map, dark])

  return (
    <>
      <div ref={container} className="map-drawing" />
      {map && points.map((point, i) => (
        <OnMap key={i} map={map} at={point}>
          <span className="pin pending"><span><Icon path={ICONS.places} /></span></span>
        </OnMap>
      ))}
    </>
  )
}
