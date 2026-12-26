import { useLayoutEffect, useRef, useState } from 'react'
import { useBack } from '../platform/backGesture'
import { Icon, ICONS } from './Icon'
import { PhotoImage } from './PhotoImage'
import { useZoom } from './useZoom'

function ZoomablePhoto({ id, alt }: { id: string; alt: string }) {
  const { area, zoom: { scale, x, y } } = useZoom()
  return (
    <div ref={area} className={scale > 1 ? 'viewer-photo enlarged' : 'viewer-photo'}>
      <div style={{ transform: `translate(${String(x)}px, ${String(y)}px) scale(${String(scale)})` }}>
        <PhotoImage id={id} alt={alt} />
      </div>
    </div>
  )
}

interface PhotoViewerProps {
  ids: string[]
  /** Position of the photo to start with. */
  start: number
  /** Name of the place or the idea. */
  name: string
  onClose: () => void
}

/** Photos in full screen. They are passed with a finger and enlarged with two. */
export function PhotoViewer({ ids, start, name, onClose }: PhotoViewerProps) {
  const [current, setCurrent] = useState(start)
  const strip = useRef<HTMLDivElement>(null)
  useBack(1, onClose)

  // Before anything is seen, so that the first photo does not appear for a moment.
  useLayoutEffect(() => {
    if (strip.current) strip.current.scrollLeft = start * strip.current.clientWidth
  }, [start])

  return (
    <main className="viewer">
      <header>
        <button type="button" aria-label="Cerrar" onClick={onClose}>
          <Icon path={ICONS.remove} />
        </button>
        <h1>{ids.length > 1 ? `${String(current + 1)} de ${String(ids.length)}` : 'Foto'}</h1>
        <span />
      </header>
      <div
        ref={strip}
        className="viewer-strip"
        role="group"
        aria-label={`Fotos de ${name}`}
        tabIndex={0}
        onScroll={({ currentTarget: { scrollLeft, clientWidth } }) => {
          setCurrent(Math.round(scrollLeft / clientWidth))
        }}
      >
        {ids.map((id, i) => <ZoomablePhoto key={id} id={id} alt={`Foto ${String(i + 1)} de ${name}`} />)}
      </div>
    </main>
  )
}
