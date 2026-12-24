import { formatDistance, nearestFirst } from './distance'
import { locationsOf, sortByName, type Place } from './place'
import type { City, Trip } from './trip'

/** Returns the places that were visited in a trip, in the order in which they were chosen. */
export function placesOfTrip({ placeIds = [] }: Trip, places: Place[]): Place[] {
  return placeIds.flatMap((id) => places.find((place) => place.id === id) ?? [])
}

/** Returns the trips where a place was visited, in the same order. */
export function tripsToPlace(placeId: string, trips: Trip[]): Trip[] {
  return trips.filter(({ placeIds }) => placeIds?.includes(placeId))
}

/** A place, and how far it is from the nearest city of a trip, if both are known. */
export interface PlaceNearCity {
  place: Place
  /** For example "a 1,2 km de Roma". */
  nearness?: string
}

/** Returns the places from the nearest to the farthest from the cities of a trip, and by name those that cannot be compared. */
export function sortByCities(places: Place[], cities: City[]): PlaceNearCity[] {
  return sortByName(places)
    .map((place) => {
      const locations = locationsOf(place)
      const nearest = cities
        .flatMap((city) => nearestFirst(locations, city.location).slice(0, 1).map(({ distance = 0 }) => ({ city, metres: distance })))
        .sort((a, b) => a.metres - b.metres).at(0)
      return { place, nearest }
    })
    // Two unknown distances give NaN, which keeps their order.
    .sort((a, b) => (a.nearest?.metres ?? Infinity) - (b.nearest?.metres ?? Infinity))
    .map(({ place, nearest }) => (
      { place, ...(nearest && { nearness: `a ${formatDistance(nearest.metres)} de ${nearest.city.name}` }) }
    ))
}
