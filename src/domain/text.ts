/** Lowercases the text and removes accents, to compare what the user writes. */
export function normalizeText(text: string): string {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}

/** Leaves only letters, digits and single spaces, to compare names such as "Saint-Tropez". */
export function toKey(name: string): string {
  return normalizeText(name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}
