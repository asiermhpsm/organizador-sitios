import { act, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { fakeDarkMode } from '../../tests/fixtures/darkMode'
import { maps, resetMaps } from '../../tests/fixtures/maplibre'
import { LocationMap } from './LocationMap'

vi.mock('maplibre-gl', () => import('../../tests/fixtures/maplibre'))

const POINT = { lat: 40.41, lng: -3.7 }
const area = () => screen.queryByRole('group', { name: 'Mapa de la ubicación' })
/** Waits until as many maps as these have their drawing. */
const drawn = (count: number) => waitFor(() => {
  expect(maps.created).toHaveLength(count)
  expect(maps.created[count - 1].styles).not.toEqual([])
})
const setOnline = (online: boolean) => { vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online) }
const emit = (name: string, event?: object) => { act(() => { maps.created[maps.created.length - 1].emit(name, event) }) }

beforeEach(() => { resetMaps() })

test('shows the point in a map that does not move, with the colours of the phone', async () => {
  const setDark = fakeDarkMode(true)
  render(<LocationMap points={[POINT]} />)
  await drawn(1)

  const [map] = maps.created
  expect(map.options).toMatchObject({ interactive: false, bounds: [[-3.7, 40.41], [-3.7, 40.41]] })
  expect(map.styles).toEqual(['https://tiles.openfreemap.org/styles/dark'])
  expect(area()?.querySelector<HTMLElement>('[data-at]')?.dataset.at).toBe('40.41,-3.7')

  act(() => { setDark(false) })
  expect(map.styles[map.styles.length - 1]).toBe('https://tiles.openfreemap.org/styles/bright')
})

test('another point needs another map', async () => {
  fakeDarkMode()
  const { rerender, unmount } = render(<LocationMap points={[POINT]} />)
  await drawn(1)
  rerender(<LocationMap points={[{ ...POINT }]} />)
  expect(maps.created).toHaveLength(1)

  rerender(<LocationMap points={[POINT, { lat: 40.5, lng: -3.6 }]} />)
  await drawn(2)
  expect(maps.created.map(({ removed }) => removed)).toEqual([true, false])
  unmount()
  expect(maps.created[1].removed).toBe(true)
})

test('without connection there is no map until it comes back', async () => {
  fakeDarkMode()
  setOnline(false)
  render(<LocationMap points={[POINT]} />)
  expect(area()).not.toBeInTheDocument()

  setOnline(true)
  act(() => { dispatchEvent(new Event('online')) })

  await drawn(1)
  expect(area()).toBeInTheDocument()
})

test('disappears if the drawing of the map cannot be downloaded, and returns with the connection', async () => {
  fakeDarkMode()
  maps.withoutStyle = true
  render(<LocationMap points={[POINT]} />)
  await drawn(1)
  emit('error')
  expect(area()).not.toBeInTheDocument()

  maps.withoutStyle = false
  act(() => { dispatchEvent(new Event('online')) })
  await drawn(2)
  expect(area()).toBeInTheDocument()
})

test('stays if a piece fails but others arrive', async () => {
  fakeDarkMode()
  render(<LocationMap points={[POINT]} />)
  await drawn(1)
  await act(() => Promise.resolve())
  emit('error')
  expect(area()).toBeInTheDocument()
  emit('sourcedata', { tile: {} })
  emit('idle')
  expect(area()).toBeInTheDocument()

  // What already works is not repeated.
  act(() => { dispatchEvent(new Event('online')) })
  expect(maps.created).toHaveLength(1)
})

test('disappears if nothing could be drawn, or the phone cannot draw maps', async () => {
  fakeDarkMode()
  const { unmount } = render(<LocationMap points={[POINT]} />)
  await drawn(1)
  await act(() => Promise.resolve())
  emit('sourcedata')
  emit('idle')
  expect(area()).not.toBeInTheDocument()
  unmount()

  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  maps.fail = true
  render(<LocationMap points={[POINT]} />)
  await waitFor(() => { expect(area()).not.toBeInTheDocument() })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
