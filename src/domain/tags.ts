import { normalizeText } from './text'

const MAX_SUGGESTIONS = 8

const isSameTag = (a: string) => (b: string) => normalizeText(a) === normalizeText(b)

/** Returns each text once, the most used first. */
export function sortByUse(texts: string[]): string[] {
  const uses = new Map<string, number>()
  for (const text of texts) uses.set(text, (uses.get(text) ?? 0) + 1)
  return [...uses].sort(([a, m], [b, n]) => n - m || a.localeCompare(b, 'es')).map(([text]) => text)
}

/** Returns every tag in use, the most used first. */
export function knownTags(places: { tags: string[] }[]): string[] {
  return sortByUse(places.flatMap(({ tags }) => tags))
}

/**
 * Adds one tag. Blank and repeated tags are ignored, and a known tag keeps its spelling
 * even if it is written with other accents or capitals.
 */
export function addTag(tags: string[], text: string, known: string[]): string[] {
  const tag = text.trim().replace(/\s+/g, ' ')
  if (!tag || tags.some(isSameTag(tag))) return tags
  return [...tags, known.find(isSameTag(tag)) ?? tag]
}

/** Returns the known tags that contain the text and are not chosen yet. */
export function suggestTags(known: string[], chosen: string[], text: string): string[] {
  const query = normalizeText(text)
  return known
    .filter((tag) => normalizeText(tag).includes(query) && !chosen.some(isSameTag(tag)))
    .slice(0, MAX_SUGGESTIONS)
}
