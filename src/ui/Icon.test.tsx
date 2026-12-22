import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { INITIAL_CATEGORIES } from '../domain/category'
import { CategoryIcon } from './Icon'

const drawing = (name: string) => render(<CategoryIcon name={name} />).container.innerHTML

test('every initial category has its own drawing', () => {
  expect(new Set(INITIAL_CATEGORIES.map(({ icon }) => drawing(icon))).size).toBe(INITIAL_CATEGORIES.length)
})

test('an unknown icon shows the one of "Otros"', () => {
  expect(drawing('unknown')).toBe(drawing('other'))
})
