import { screen } from '@testing-library/react'
import { act } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { fakeGeolocation } from '../tests/fixtures/geolocation'

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false], updateServiceWorker: vi.fn() }),
}))

beforeEach(() => {
  vi.resetModules()
  fakeGeolocation()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  document.body.innerHTML = ''
})

test('starts the app in the page', async () => {
  document.body.innerHTML = '<div id="root"></div>'

  await act(() => import('./main'))

  expect(await screen.findByRole('heading', { name: 'Sitios' })).toBeInTheDocument()
})

test('fails with a clear message when the page has no root element', async () => {
  await expect(import('./main')).rejects.toThrow('Missing #root element')
})
