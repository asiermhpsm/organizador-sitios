import { useRef } from 'react'
import { formatCoordinates } from '../domain/coordinates'
import { formatDistance } from '../domain/distance'
import { locate } from '../platform/location'
import { Icon, ICONS } from './Icon'
import { TextField } from './TextField'

/** Smallest margin shown, because no phone is more precise. */
const MIN_MARGIN_METRES = 10

const PROBLEMS = {
  denied: 'Rincones no tiene permiso para ver tu ubicación. Revísalo en Ajustes > Privacidad y seguridad > Localización.',
  unavailable: 'No se ha podido encontrar tu ubicación. Inténtalo de nuevo o pega las coordenadas.',
}

interface LocationFieldProps {
  /** Which location it is. */
  label?: string
  /** Coordinates as the user writes them. */
  value: string
  error?: string
  onChange: (coordinates: string) => void
  locating: boolean
  onLocatingChange: (locating: boolean) => void
  /** Where the coordinates come from, or why there are none. */
  message: string
  onMessageChange: (message: string) => void
  onSearch: () => void
}

/** Location of a place: the current one, one found by name or pasted coordinates. */
export function LocationField(props: LocationFieldProps) {
  const { label = 'Ubicación', value, error, onChange, locating, onLocatingChange, message, onMessageChange, onSearch } = props
  const latest = useRef(0)

  // What the user does next wins over a position still being looked for.
  const stopLocating = () => {
    latest.current += 1
    onLocatingChange(false)
  }

  const write = (coordinates: string) => {
    stopLocating()
    onMessageChange('')
    onChange(coordinates)
  }

  const fillCurrent = async () => {
    latest.current += 1
    const request = latest.current
    onLocatingChange(true)
    onMessageChange('')
    const result = await locate()
    if (request !== latest.current) return
    onLocatingChange(false)
    if ('problem' in result) {
      onMessageChange(PROBLEMS[result.problem])
      return
    }
    onChange(formatCoordinates(result.position))
    onMessageChange(`Ubicación actual, con un margen de unos ${formatDistance(Math.max(result.margin, MIN_MARGIN_METRES))}.`)
  }

  return (
    <TextField
      label={label}
      placeholder="O pega coordenadas: 40.41, -3.70"
      value={value}
      error={error}
      onChange={write}
    >
      <button type="button" className="secondary locate" disabled={locating} onClick={() => { void fillCurrent() }}>
        <Icon path={ICONS.places} />
        {locating ? 'Buscando tu ubicación...' : 'Usar mi ubicación actual'}
      </button>
      <button type="button" className="secondary locate" onClick={() => { stopLocating(); onSearch() }}>
        <Icon path={ICONS.search} />
        Buscar por nombre
      </button>
      <p className="hint" aria-live="polite">{message}</p>
    </TextField>
  )
}
