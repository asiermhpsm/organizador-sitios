import { useLayoutEffect, useRef, type RefObject } from 'react'

/** How far each list was scrolled, and what it was showing. */
const positions = new Map<string, { content: string; top: number }>()

/**
 * Returns a list to where it was when it is shown again.
 * @param content What it shows, such as its search and filters: with a different one it starts at the top.
 * @returns What to give to the element that scrolls.
 */
export function useScrollMemory<E extends HTMLElement>(name: string, content = ''): RefObject<E | null> {
  const list = useRef<E>(null)
  const shown = useRef(content)

  useLayoutEffect(() => { shown.current = content }, [content])

  // Before anything is seen, so that the start of the list does not appear for a moment.
  useLayoutEffect(() => {
    const element = list.current
    if (!element) return
    const saved = positions.get(name)
    if (saved?.content === shown.current) element.scrollTop = saved.top
    let top = element.scrollTop
    // When it is closed it is too late to ask: without the tab bar the list is taller, and the end moves.
    const onScroll = () => { top = element.scrollTop }
    element.addEventListener('scroll', onScroll)
    return () => {
      element.removeEventListener('scroll', onScroll)
      positions.set(name, { content: shown.current, top })
    }
  }, [name])

  return list
}
