import { DIFFICULTY_LABELS, PRICE_LABELS, SETTING_LABELS } from '../domain/describe'

/** Options shared by the form and the filters. */
export const PRICE_OPTIONS = ([1, 2, 3, 4] as const).map((value) => ({ value, label: PRICE_LABELS[value] }))
export const SETTING_OPTIONS = (['indoor', 'outdoor'] as const).map((value) => ({ value, label: SETTING_LABELS[value] }))
export const DIFFICULTY_OPTIONS = (['easy', 'moderate', 'hard'] as const).map((value) => ({
  value,
  label: DIFFICULTY_LABELS[value],
}))

/** Options for free text: those in use, and the chosen ones even if nothing has them any more. */
export const textOptions = (inUse: string[], chosen: string[] = []) =>
  [...new Set([...inUse, ...chosen])].map((value) => ({ value, label: value }))
