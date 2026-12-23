/** Answer of the search service with these invented places, in the format it really uses. */
export function photonAnswer(...places: { lat: number; lng: number; [field: string]: unknown }[]): object {
  return {
    type: 'FeatureCollection',
    features: places.map(({ lat, lng, ...properties }) => ({
      type: 'Feature',
      properties: { osm_type: 'N', osm_id: 1, countrycode: 'ES', ...properties },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    })),
  }
}

export const ALFIL = {
  name: 'Café Alfil', street: 'Calle Inventada', housenumber: '3', district: 'Centro', city: 'Madrid',
  state: 'Comunidad de Madrid', country: 'España', lat: 40.4100001, lng: -3.70000004,
}
export const ALFIL_FAR = { name: 'Café Alfil', state: 'Andalucía', country: 'España', lat: 37.2, lng: -3.6 }
