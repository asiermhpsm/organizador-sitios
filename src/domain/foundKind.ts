import { findCategoryByName, type Category } from './category'
import type { FoundPlace } from './geocoding'

/** What a place found on the Internet is. */
export interface FoundKind {
  label: string
  /** Key of one of the drawings of the categories. Without it, it has no drawing of its own. */
  icon?: string
  /** Category of a new installation where it fits. */
  categoryId?: string
}

type Row = [label: string, icon?: string, categoryId?: string]

/** The most common things of OpenStreetMap, by their tag. Those with only a key are for the rest of its values. */
const KINDS = new Map(Object.entries<Row>({
  'amenity restaurant': ['Restaurante', 'restaurant', 'restaurant'],
  'amenity fast_food': ['Comida rápida', 'restaurant', 'restaurant'],
  'amenity food_court': ['Zona de restaurantes', 'restaurant', 'restaurant'],
  'amenity bar': ['Bar', 'bar', 'bar'],
  'amenity pub': ['Pub', 'beer', 'bar'],
  'amenity biergarten': ['Cervecería', 'beer', 'bar'],
  'amenity nightclub': ['Discoteca', 'music', 'bar'],
  'amenity cafe': ['Café', 'cafe', 'cafe'],
  'amenity ice_cream': ['Heladería', 'iceCream', 'bakery'],
  'amenity marketplace': ['Mercado', 'market', 'market'],
  'amenity theatre': ['Teatro', 'culture', 'culture'],
  'amenity cinema': ['Cine', 'culture', 'culture'],
  'amenity arts_centre': ['Centro cultural', 'monument', 'culture'],
  'amenity library': ['Biblioteca', 'book', 'culture'],
  'amenity place_of_worship': ['Templo', 'monument', 'culture'],
  'amenity fountain': ['Fuente', 'monument', 'culture'],
  'amenity parking': ['Aparcamiento', 'car'],
  'building church': ['Iglesia', 'monument', 'culture'],
  'building cathedral': ['Catedral', 'monument', 'culture'],
  building: ['Edificio'],
  'craft brewery': ['Cervecería', 'beer', 'bar'],
  'craft winery': ['Bodega', 'bar', 'bar'],
  'tourism museum': ['Museo', 'monument', 'culture'],
  'tourism gallery': ['Galería de arte', 'monument', 'culture'],
  'tourism artwork': ['Obra de arte', 'monument', 'culture'],
  'tourism attraction': ['Atracción turística', 'camera'],
  'tourism viewpoint': ['Mirador', 'binoculars', 'nature'],
  'tourism picnic_site': ['Merendero', 'nature', 'nature'],
  'tourism zoo': ['Zoológico', 'paw', 'leisure'],
  'tourism aquarium': ['Acuario', 'paw', 'leisure'],
  'tourism theme_park': ['Parque de atracciones', 'leisure', 'leisure'],
  'tourism camp_site': ['Camping', 'bed'],
  'tourism hotel': ['Hotel', 'bed'],
  'tourism hostel': ['Albergue', 'bed'],
  'tourism guest_house': ['Casa rural o pensión', 'bed'],
  'tourism alpine_hut': ['Refugio de montaña', 'bed', 'nature'],
  'historic castle': ['Castillo', 'monument', 'culture'],
  'historic monument': ['Monumento', 'monument', 'culture'],
  'historic memorial': ['Monumento', 'monument', 'culture'],
  'historic archaeological_site': ['Yacimiento', 'monument', 'culture'],
  'historic ruins': ['Ruinas', 'monument', 'culture'],
  historic: ['Lugar histórico', 'monument', 'culture'],
  'leisure park': ['Parque', 'nature', 'nature'],
  'leisure garden': ['Jardín', 'nature', 'nature'],
  'leisure nature_reserve': ['Reserva natural', 'nature', 'nature'],
  'leisure sports_centre': ['Centro deportivo', 'leisure', 'leisure'],
  'leisure fitness_centre': ['Gimnasio', 'leisure', 'leisure'],
  'leisure swimming_pool': ['Piscina', 'leisure', 'leisure'],
  'leisure water_park': ['Parque acuático', 'leisure', 'leisure'],
  'leisure stadium': ['Estadio', 'leisure', 'leisure'],
  'leisure bowling_alley': ['Bolera', 'leisure', 'leisure'],
  'leisure escape_game': ['Sala de escape', 'leisure', 'leisure'],
  leisure: ['Ocio', 'leisure', 'leisure'],
  'natural peak': ['Pico', 'route', 'nature'],
  'natural volcano': ['Volcán', 'route', 'nature'],
  'natural beach': ['Playa', 'beach', 'nature'],
  'natural cave_entrance': ['Cueva', 'nature', 'nature'],
  'natural spring': ['Manantial', 'nature', 'nature'],
  'natural water': ['Lago o embalse', 'nature', 'nature'],
  'natural wood': ['Bosque', 'nature', 'nature'],
  natural: ['Naturaleza', 'nature', 'nature'],
  'waterway waterfall': ['Cascada', 'nature', 'nature'],
  waterway: ['Río o arroyo', 'nature', 'nature'],
  'boundary national_park': ['Parque nacional', 'nature', 'nature'],
  'boundary protected_area': ['Espacio protegido', 'nature', 'nature'],
  'shop bakery': ['Panadería', 'bakery', 'bakery'],
  'shop pastry': ['Pastelería', 'bakery', 'bakery'],
  'shop confectionery': ['Confitería', 'bakery', 'bakery'],
  'shop chocolate': ['Chocolatería', 'bakery', 'bakery'],
  'shop books': ['Librería', 'book', 'shop'],
  'shop games': ['Tienda de juegos', 'shop', 'shop'],
  'shop toys': ['Juguetería', 'shop', 'shop'],
  'shop clothes': ['Tienda de ropa', 'shop', 'shop'],
  'shop shoes': ['Zapatería', 'shop', 'shop'],
  'shop florist': ['Floristería', 'shop', 'shop'],
  'shop wine': ['Vinoteca', 'bar', 'shop'],
  'shop supermarket': ['Supermercado', 'shop', 'shop'],
  'shop mall': ['Centro comercial', 'shop', 'shop'],
  'shop department_store': ['Grandes almacenes', 'shop', 'shop'],
  shop: ['Tienda', 'shop', 'shop'],
  'highway path': ['Camino', 'route', 'route'],
  'highway footway': ['Camino', 'route'],
  'highway track': ['Camino', 'route', 'route'],
  'highway bus_stop': ['Parada de autobús'],
  highway: ['Calle'],
  'railway station': ['Estación'],
  'place square': ['Plaza'],
  'place house': ['Dirección'],
  'place island': ['Isla'],
  'place suburb': ['Barrio'],
  'place quarter': ['Barrio'],
  'place neighbourhood': ['Barrio'],
}))

/** Says what a place found on the Internet is, as the user would call it. */
export function describeKind({ tag = '', isTown }: Pick<FoundPlace, 'tag' | 'isTown'>): FoundKind {
  if (isTown) return { label: 'Ciudad o pueblo' }
  const [label, icon, categoryId] = KINDS.get(tag) ?? KINDS.get(tag.split(' ')[0]) ?? ['Otro lugar']
  return { label, icon, categoryId }
}

/**
 * Returns the id of the category where a place found on the Internet probably fits: one that the user has called like
 * that, or that of a new installation if it still exists.
 */
export function suggestCategory(place: Pick<FoundPlace, 'tag' | 'isTown'>, categories: Category[]): string | undefined {
  const { label, categoryId } = describeKind(place)
  return (findCategoryByName(categories, label) ?? categories.find(({ id }) => id === categoryId))?.id
}
