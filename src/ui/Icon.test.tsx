import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { INITIAL_CATEGORIES } from '../domain/category'
import { CATEGORY_ICONS, CategoryIcon } from './Icon'

const drawing = (name: string) => render(<CategoryIcon name={name} />).container.innerHTML

test('every initial category has its own drawing', () => {
  expect(new Set(INITIAL_CATEGORIES.map(({ icon }) => drawing(icon))).size).toBe(INITIAL_CATEGORIES.length)
})

test('there are 24 different drawings, each with its own name', () => {
  const names = Object.keys(CATEGORY_ICONS)

  expect(new Set(names.map(drawing)).size).toBe(24)
  expect(new Set(names.map((name) => CATEGORY_ICONS[name].label)).size).toBe(24)
})

test('never changes the names saved in the phone', () => {
  expect(Object.keys(CATEGORY_ICONS)).toEqual([
    ...INITIAL_CATEGORIES.map(({ icon }) => icon).filter((icon) => icon !== 'other'),
    'bed', 'beach', 'binoculars', 'music', 'book', 'beer', 'iceCream', 'monument', 'heart', 'paw', 'camera', 'car',
    'other',
  ])
})

test('an unknown icon shows the one of "Otros"', () => {
  expect(drawing('unknown')).toBe(drawing('other'))
  expect(drawing('toString')).toBe(drawing('other'))
})
