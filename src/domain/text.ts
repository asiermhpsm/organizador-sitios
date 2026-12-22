/** Lowercases the text and removes accents, to compare what the user writes. */
export function normalizeText(text: string): string {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}
