import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { useAppUpdate } from '../platform/appUpdate'
import { UpdateNotice } from './UpdateNotice'

vi.mock('../platform/appUpdate', () => ({ useAppUpdate: vi.fn() }))

test('shows nothing while the app is up to date', () => {
  vi.mocked(useAppUpdate).mockReturnValue({ available: false, apply: vi.fn() })

  render(<UpdateNotice busy={false} />)

  expect(screen.getByRole('status')).toBeEmptyDOMElement()
})

test('updates only when the user presses the button', async () => {
  const apply = vi.fn()
  vi.mocked(useAppUpdate).mockReturnValue({ available: true, apply })

  render(<UpdateNotice busy={false} />)

  expect(screen.getByRole('status')).toHaveTextContent('Hay una versión nueva')
  expect(apply).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }))

  expect(apply).toHaveBeenCalledOnce()
})

test('stays hidden while the user is writing', () => {
  vi.mocked(useAppUpdate).mockReturnValue({ available: true, apply: vi.fn() })

  render(<UpdateNotice busy />)

  expect(screen.getByRole('status')).toBeEmptyDOMElement()
})
