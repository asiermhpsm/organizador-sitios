import { useEffect, useId, useLayoutEffect } from 'react'

/** Screens open over others, and how to close the last one. */
interface Layer {
  depth: number
  onBack: () => void
}

/** In the order in which they appeared: the last one is over the others. */
const layers = new Map<string, Layer>()
/** Ids of the screens that have something that is not kept anywhere. */
const unsaved = new Set<string>()

const depthOf = (state: unknown) => (state as { depth?: number } | null)?.depth ?? 0

/** Steps back that the browser has. When the app loads again with something open, they are those of before. */
let steps = depthOf(history.state)
/** Whether the browser is still going where the app asked. */
let moving = false
let scheduled = false

/** Leaves in the browser one step back for each open screen. The gesture of the phone uses them. */
function matchHistory(): void {
  scheduled = false
  if (moving) return
  const wanted = [...layers.values()].reduce((total, { depth }) => total + depth, 0)
  if (wanted < steps) {
    moving = true
    history.go(wanted - steps)
  }
  while (wanted > steps) {
    steps += 1
    history.pushState({ depth: steps }, '')
  }
}

/** Waits until every screen has said how it is after a change. */
function schedule(): void {
  if (scheduled) return
  scheduled = true
  queueMicrotask(matchHistory)
}

/** Closes the last screen when the user goes back. Going forward opens nothing: the steps are matched again. */
function onPopState({ state }: PopStateEvent): void {
  const isBack = !moving && depthOf(state) < steps
  moving = false
  steps = depthOf(state)
  if (isBack && (unsaved.size === 0 || window.confirm('¿Salir sin guardar los cambios?'))) {
    [...layers.values()].findLast(({ depth }) => depth > 0)?.onBack()
  }
  schedule()
}

window.addEventListener('popstate', onPopState)

/**
 * Lets the user go back with the gesture from the edge of the screen.
 * @param depth How many screens are open over the first one of this component.
 * @param onBack Closes the last one.
 */
export function useBack(depth: number, onBack: () => void): void {
  const id = useId()

  useLayoutEffect(() => () => {
    layers.delete(id)
    schedule()
  }, [id])

  useLayoutEffect(() => {
    layers.set(id, { depth, onBack })
    schedule()
  })
}

/** Asks before leaving with the gesture while there are changes that would be lost. */
export function useUnsaved(changed: boolean): void {
  const id = useId()

  useEffect(() => {
    if (!changed) return
    unsaved.add(id)
    return () => { unsaved.delete(id) }
  }, [id, changed])
}
