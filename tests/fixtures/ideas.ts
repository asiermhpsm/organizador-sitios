import * as fc from 'fast-check'
import type { Idea, IdeaData } from '../../src/domain/idea'

let created = 0

/** Invented idea with only the required fields, plus those given. */
export function sampleIdea(fields: Partial<Idea> = {}): Idea {
  created += 1
  return {
    id: `idea-${String(created)}`,
    name: 'Idea',
    recipients: [],
    occasions: [],
    bought: false,
    createdAt: 1,
    updatedAt: 1,
    ...fields,
  }
}

/** Invented idea with every field filled. */
export const FULL_IDEA: IdeaData = {
  name: 'Libro de aperturas',
  recipients: ['Marta', 'Luis'],
  occasions: ['Cumpleaños'],
  bought: true,
  price: 24.95,
  website: 'https://libreria.example/aperturas',
  shop: 'Librería El Peón',
  location: { lat: 40.41, lng: -3.7 },
  notes: 'Tapa dura\nCon dedicatoria',
}

const text = fc.string({ minLength: 1 }).map((value) => value.trim()).filter(Boolean)
const degrees = (limit: number) => fc.integer({ min: -limit * 1e6, max: limit * 1e6 }).map((n) => n / 1e6 + 0)

/** Any valid idea, with any combination of optional fields. */
export const ideaDataArbitrary: fc.Arbitrary<IdeaData> = fc.record(
  {
    name: text,
    recipients: fc.array(fc.constantFrom('Ana', 'Luis', 'Marta')),
    occasions: fc.array(fc.constantFrom('Navidad', 'Cumpleaños')),
    bought: fc.boolean(),
    price: fc.integer({ min: 0, max: 99999999 }).map((cents) => cents / 100),
    website: fc.webUrl().map((url) => new URL(url).href),
    shop: text,
    location: fc.record({ lat: degrees(90), lng: degrees(180) }, { noNullPrototype: true }),
    notes: text,
  },
  { requiredKeys: ['name', 'recipients', 'occasions', 'bought'], noNullPrototype: true },
)
