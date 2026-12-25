import { formatCoordinates, parseCoordinates } from './coordinates'
import type { IdeaData } from './idea'
import { explainLocation } from './locationForm'
import { parseWebsite, withoutEmpty, WRONG_WEBSITE } from './placeForm'

/** Contents of the add and edit screen, as the user writes them. */
export interface IdeaForm {
  name: string
  recipients: string[]
  occasions: string[]
  price: string
  website: string
  shop: string
  coordinates: string
  bought: boolean
  notes: string
}

/** Message for each field that cannot be saved. */
export type IdeaFormErrors = Partial<Record<'name' | 'price' | 'website' | 'coordinates', string>>

export type IdeaFormResult = { data: IdeaData } | { errors: IdeaFormErrors }

/** Form of a new idea. */
export const EMPTY_IDEA_FORM: IdeaForm = {
  name: '',
  recipients: [],
  occasions: [],
  price: '',
  website: '',
  shop: '',
  coordinates: '',
  bought: false,
  notes: '',
}

/** Fills the form with a saved idea. */
export function toIdeaForm(idea: IdeaData): IdeaForm {
  return {
    name: idea.name,
    recipients: idea.recipients,
    occasions: idea.occasions,
    price: idea.price === undefined ? '' : String(idea.price).replace('.', ','),
    website: idea.website ?? '',
    shop: idea.shop ?? '',
    coordinates: idea.location ? formatCoordinates(idea.location) : '',
    bought: idea.bought,
    notes: idea.notes ?? '',
  }
}

/** Reads "25", "24,95" or "24.95 €". "1.500" is not read, because it could be 1.5 or 1500. */
function parseEuros(text: string): number | undefined {
  const match = /^(\d{1,6}(?:[.,]\d{1,2})?)\s*€?$/.exec(text)
  return match ? Number(match[1].replace(',', '.')) : undefined
}

/** Turns the form into an idea, or explains which fields are wrong. */
export function parseIdeaForm(form: IdeaForm): IdeaFormResult {
  const name = form.name.trim()
  const euros = form.price.trim()
  const web = form.website.trim()
  const coordinates = form.coordinates.trim()

  const price = parseEuros(euros)
  const website = parseWebsite(web)
  const location = parseCoordinates(coordinates)

  const errors: IdeaFormErrors = {
    ...(!name && { name: 'Escribe un nombre.' }),
    ...(euros && price === undefined && { price: 'Escribe solo los euros, sin punto de miles. Ejemplo: 24,95' }),
    ...(web && !website && { website: WRONG_WEBSITE }),
    ...(coordinates && !location && { coordinates: explainLocation(coordinates) }),
  }
  if (Object.keys(errors).length > 0) return { errors }

  return {
    data: withoutEmpty<IdeaData>({
      name,
      recipients: form.recipients,
      occasions: form.occasions,
      bought: form.bought,
      price,
      website: web ? website : undefined,
      shop: form.shop.trim(),
      location,
      notes: form.notes.trim(),
    }),
  }
}
