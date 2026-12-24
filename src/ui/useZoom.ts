import { useEffect, useRef, useState } from 'react'
import { fitInside, moveZoom, NO_ZOOM, readFingers, type Fingers } from '../domain/zoom'

/** Enlarges the photo inside an area with two fingers, and moves it with one while it is enlarged. */
export function useZoom() {
  const area = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(NO_ZOOM)

  useEffect(() => {
    const element = area.current
    if (!element) return
    let current = NO_ZOOM
    let last: Fingers | undefined

    const read = ({ touches }: TouchEvent): Fingers | undefined => {
      const { left, top, width, height } = element.getBoundingClientRect()
      const points = [...touches].slice(0, 2).map(({ clientX, clientY }) => (
        { x: clientX - left - width / 2, y: clientY - top - height / 2 }
      ))
      return points.length > 0 ? readFingers(points) : undefined
    }
    // With the whole photo, one finger is left to the browser, which passes to the other photo.
    const isOurs = ({ touches }: TouchEvent) => touches.length > 1 || current.scale > 1

    const restart = (event: TouchEvent) => {
      if (isOurs(event) && event.cancelable) event.preventDefault()
      last = read(event)
    }
    const move = (event: TouchEvent) => {
      const image = element.querySelector('img')
      const fingers = read(event)
      if (!isOurs(event) || !last || !fingers || !image?.naturalWidth) return
      if (event.cancelable) event.preventDefault()
      const size = { width: element.clientWidth, height: element.clientHeight }
      const photo = fitInside({ width: image.naturalWidth, height: image.naturalHeight }, size)
      current = moveZoom(current, last, fingers, photo, size)
      last = fingers
      setZoom(current)
    }

    // React does not let its own listeners stop the gestures of the browser.
    element.addEventListener('touchstart', restart, { passive: false })
    element.addEventListener('touchmove', move, { passive: false })
    element.addEventListener('touchend', restart)
    element.addEventListener('touchcancel', restart)
    return () => {
      element.removeEventListener('touchstart', restart)
      element.removeEventListener('touchmove', move)
      element.removeEventListener('touchend', restart)
      element.removeEventListener('touchcancel', restart)
    }
  }, [])

  return { area, zoom }
}
