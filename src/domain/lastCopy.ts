/** The last copy that was made in this phone. */
export interface LastCopy {
  /** Milliseconds since 1970. */
  at: number
  /** Whether there were photos that were left out. */
  withoutPhotos: boolean
}

/** Writes when the last copy was made, for example "Última copia: 3 de mayo de 2026, sin fotos.". */
export function describeLastCopy(copy: LastCopy | undefined): string {
  if (!copy) return 'Última copia: no consta. Se apuntará cuando crees la próxima.'
  const date = new Intl.DateTimeFormat('es', { dateStyle: 'long' }).format(copy.at)
  return `Última copia: ${date}${copy.withoutPhotos ? ', sin fotos' : ''}.`
}
