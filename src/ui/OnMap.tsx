import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Coordinates } from '../domain/place'
import { Marker, type MapLibre } from './mapLibrary'

interface OnMapProps {
  map: MapLibre
  at: Coordinates
  children: ReactNode
}

/** Puts something in a point of the map. */
export function OnMap({ map, at: { lat, lng }, children }: OnMapProps) {
  const [element] = useState(() => document.createElement('div'))

  useEffect(() => {
    const marker = new Marker({ element }).setLngLat([lng, lat]).addTo(map)
    return () => { marker.remove() }
  }, [map, element, lat, lng])

  return createPortal(children, element)
}
