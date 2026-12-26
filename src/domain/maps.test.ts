import { expect, test } from 'vitest'
import { directionsUrl, placePageUrl } from './maps'

test('asks for the route to the exact coordinates', () => {
  expect(directionsUrl({ lat: 40.41, lng: -3.7 })).toBe(
    'https://www.google.com/maps/dir/?api=1&destination=40.41%2C+-3.7',
  )
})

test('searches the page of a place by its name, whatever characters it has', () => {
  const url = new URL(placePageUrl('Café & Té ¿#1? 100%'))

  expect(url.origin + url.pathname).toBe('https://www.google.com/maps/search/')
  expect(Object.fromEntries(url.searchParams)).toEqual({ api: '1', query: 'Café & Té ¿#1? 100%' })
})

test('without a name it opens the map', () => {
  expect(placePageUrl('')).toBe('https://www.google.com/maps/@?api=1&map_action=map')
})
