import { useRef, useState } from 'react'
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
  /** Coordinates as the user writes them. */
  value: string
  error?: string
  onChange: (coordinates: string) => void
  locating: boolean
  onLocatingChange: (locating: boolean) => void
}

/** Location of a place: the current one or pasted coordinates. */
export function LocationField({ value, error, onChange, locating, onLocatingChange }: LocationFieldProps) {
  const [message, setMessage] = useState('')
  const latest = useRef(0)

  const write = (coordinates: string) => {
    // What the user writes wins over a position still being looked for.
    latest.current += 1
    onLocatingChange(false)
    setMessage('')
    onChange(coordinates)
  }

  const fillCurrent = async () => {
    latest.current += 1
    const request = latest.current
    onLocatingChange(true)
    setMessage('')
    const result = await locate()
    if (request !== latest.current) return
    onLocatingChange(false)
    if ('problem' in result) {
      setMessage(PROBLEMS[result.problem])
      return
    }
    onChange(formatCoordinates(result.position))
    setMessage(`Ubicación actual, con un margen de unos ${formatDistance(Math.max(result.margin, MIN_MARGIN_METRES))}.`)
  }

  return (
    <TextField
      label="Ubicación"
      placeholder="O pega coordenadas: 40.41, -3.70"
      value={value}
      error={error}
      onChange={write}
    >
      <button type="button" className="secondary locate" disabled={locating} onClick={() => { void fillCurrent() }}>
        <Icon path={ICONS.places} />
        {locating ? 'Buscando tu ubicación...' : 'Usar mi ubicación actual'}
      </button>
      <p className="hint" aria-live="polite">{message}</p>
    </TextField>
  )
}
