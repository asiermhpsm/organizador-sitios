import { findCategory, type Category } from './category'
import { countPlaces, describeDetails, describeLocation } from './describe'
import { locationsOf, sortByName, type Place } from './place'

const EXPLANATION = `Cómo leer la lista:
- Estado: «Pendiente» es que aún no he ido; «Visitado», que ya he estado.
- Valoración: la mía, de 1 a 5.
- Precio: de € (barato) a €€€€ (muy caro).
- Notas: mis comentarios.
- Si falta un dato, es que no lo tengo apuntado.`

/** Writes a place, with a line for each thing known about it. */
function writePlace(place: Place, categories: Category[]): string {
  const locations = locationsOf(place)
  // A single location with its text is already among the details.
  const listed = locations.length > 1 || (locations.length === 1 && !locations[0].label)
  const lines = [
    { label: 'Categoría', value: findCategory(categories, place.categoryId).name },
    { label: 'Estado', value: place.visited ? 'Visitado' : 'Pendiente' },
    { label: 'Valoración', value: place.rating && `${String(place.rating)} de 5` },
    { label: locations.length > 1 ? 'Ubicaciones' : 'Ubicación', value: listed && locations.map(describeLocation).join('; ') },
    ...describeDetails(place),
    { label: 'Web', value: place.website },
    // The other lines are indented, so that they do not look like more data.
    { label: 'Notas', value: place.notes?.replace(/\r?\n/g, '\n  ') },
  ]
  return [place.name, ...lines.filter(({ value }) => value).map(({ label, value }) => `${label}: ${String(value)}`)].join('\n')
}

/**
 * Writes the places in alphabetical order with everything saved about them except the photos, for an AI to read.
 * It starts by explaining what the data mean.
 */
export function writePlaceList(places: Place[], categories: Category[], date: Date): string {
  const day = new Intl.DateTimeFormat('es', { dateStyle: 'long' }).format(date)
  const written = sortByName(places).map((place, i) => `${String(i + 1)}. ${writePlace(place, categories)}`)
  return `${[`Mis sitios guardados (${countPlaces(places.length)}), a ${day}.`, EXPLANATION, ...written].join('\n\n')}\n`
}
