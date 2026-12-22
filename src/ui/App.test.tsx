import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { App } from './App'

vi.mock('../platform/appUpdate', () => ({
  useAppUpdate: () => ({ available: false, apply: vi.fn() }),
}))

const tab = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Principal' })).getByRole('button', { name })

test('opens on the places screen', () => {
  render(<App />)

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sitios')
  expect(tab('Sitios')).toHaveAttribute('aria-current', 'page')
})

test.each([
  ['Ideas', 'Próximamente: regalos y webs que quieras recordar.'],
  ['Ajustes', 'Próximamente: categorías y copias de seguridad.'],
])('shows the %s screen and marks only its tab', async (name, text) => {
  render(<App />)

  await userEvent.click(tab(name))

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(name)
  expect(screen.getByText(text)).toBeInTheDocument()
  expect(tab(name)).toHaveAttribute('aria-current', 'page')
  expect(tab('Sitios')).not.toHaveAttribute('aria-current')
})

test('returns to the places screen', async () => {
  render(<App />)

  await userEvent.click(tab('Ajustes'))
  await userEvent.click(tab('Sitios'))

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sitios')
})
