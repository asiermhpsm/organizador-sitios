import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useBack, useUnsaved } from './backGesture'

const depth = () => (history.state as { depth?: number } | null)?.depth ?? 0
const expectDepth = (expected: number) => waitFor(() => { expect(depth()).toBe(expected) })
/** Lets the browser finish what it has pending. */
const settle = () => act(() => new Promise((resolve) => { setTimeout(resolve, 30) }))

interface ScreenProps {
  open: number
  onBack: () => void
  changed?: boolean
}

function Screen({ open, onBack, changed = false }: ScreenProps) {
  useBack(open, onBack)
  useUnsaved(changed)
  return undefined
}

let push: ReturnType<typeof vi.spyOn>
let go: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  push = vi.spyOn(history, 'pushState')
  go = vi.spyOn(history, 'go')
})

afterEach(async () => {
  cleanup()
  await settle()
  await expectDepth(0)
})

test('there is one step back for each open screen', async () => {
  const onBack = vi.fn()
  const { rerender, unmount } = render(<Screen open={0} onBack={onBack} />)
  await settle()
  expect(push).not.toHaveBeenCalled()

  rerender(<Screen open={2} onBack={onBack} />)
  await expectDepth(2)
  rerender(<Screen open={1} onBack={onBack} />)
  await expectDepth(1)
  rerender(<Screen open={1} onBack={onBack} />)
  await settle()
  expect(push).toHaveBeenCalledTimes(2)
  expect(go).toHaveBeenCalledTimes(1)

  unmount()
  await expectDepth(0)
  // Only the app went back, not the user.
  expect(onBack).not.toHaveBeenCalled()
})

test('the gesture closes the last screen, first the ones inside another', async () => {
  const closed: string[] = []
  const screens = (outer: number, inner: number) => (
    <>
      <Screen open={outer} onBack={() => { closed.push(`outer ${String(outer)}`) }} />
      <Screen open={inner} onBack={() => { closed.push(`inner ${String(inner)}`) }} />
    </>
  )
  const { rerender } = render(screens(1, 0))
  await expectDepth(1)
  rerender(screens(1, 1))
  await expectDepth(2)

  history.back()
  await waitFor(() => { expect(closed).toEqual(['inner 1']) })
  rerender(screens(1, 0))
  await settle()
  history.back()
  await waitFor(() => { expect(closed).toEqual(['inner 1', 'outer 1']) })
  rerender(screens(0, 0))
  await settle()

  expect(depth()).toBe(0)
})

test('a screen that stays open keeps its step', async () => {
  const onBack = vi.fn()
  render(<Screen open={1} onBack={onBack} />)
  await expectDepth(1)

  history.back()
  await waitFor(() => { expect(onBack).toHaveBeenCalledOnce() })

  await expectDepth(1)
})

test('going forward opens nothing', async () => {
  const onBack = vi.fn()
  const { rerender } = render(<Screen open={1} onBack={onBack} />)
  await expectDepth(1)
  rerender(<Screen open={0} onBack={onBack} />)
  await expectDepth(0)
  await settle()

  history.forward()
  await settle()

  await expectDepth(0)
  expect(onBack).not.toHaveBeenCalled()
})

test('something opened while the browser is still going back has its step', async () => {
  const onBack = vi.fn()
  const { rerender } = render(<Screen open={2} onBack={onBack} />)
  await expectDepth(2)

  rerender(<Screen open={0} onBack={onBack} />)
  await Promise.resolve()
  rerender(<Screen open={1} onBack={onBack} />)
  await settle()

  await expectDepth(1)
  expect(onBack).not.toHaveBeenCalled()
  history.back()
  await waitFor(() => { expect(onBack).toHaveBeenCalledOnce() })
})

test('asks before losing changes, only while there are any', async () => {
  const onBack = vi.fn()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  const { rerender } = render(<Screen open={1} onBack={onBack} changed />)
  await expectDepth(1)

  history.back()
  await waitFor(() => { expect(confirm).toHaveBeenCalledExactlyOnceWith('¿Salir sin guardar los cambios?') })
  await expectDepth(1)
  expect(onBack).not.toHaveBeenCalled()

  confirm.mockReturnValue(true)
  history.back()
  await waitFor(() => { expect(onBack).toHaveBeenCalledOnce() })
  await settle()

  rerender(<Screen open={1} onBack={onBack} />)
  history.back()
  await waitFor(() => { expect(onBack).toHaveBeenCalledTimes(2) })
  expect(confirm).toHaveBeenCalledTimes(2)
})

test('the steps left by the previous time are removed when the app loads again', async () => {
  history.pushState({ depth: 1 }, '')
  history.pushState({ depth: 2 }, '')
  vi.resetModules()
  const reloaded = await import('./backGesture')
  function Reloaded({ open }: { open: number }) {
    reloaded.useBack(open, () => undefined)
    return undefined
  }

  const { rerender, unmount } = render(<Reloaded open={0} />)
  await expectDepth(0)
  await settle()
  rerender(<Reloaded open={1} />)
  await expectDepth(1)
  unmount()
})
