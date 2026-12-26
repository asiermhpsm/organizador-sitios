import { parsePlusCode } from './plusCode'

export const WRONG_COORDINATES = 'No reconozco estas coordenadas. Ejemplo: 40.41, -3.70'
export const UNREAD_CODE = 'Este Plus Code no se ha podido leer. Escribe detrás su ciudad. Ejemplo: C875+G4 Madrid'
export const REPEATED_LOCATION = 'Esta ubicación ya está añadida.'

/** Explains why a text is not a location. */
export function explainLocation(text: string): string {
  return parsePlusCode(text) ? UNREAD_CODE : WRONG_COORDINATES
}
