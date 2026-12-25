import { useRef, useState } from 'react'
import { formatCoordinates } from '../domain/coordinates'
import { formatDistance } from '../domain/distance'
import { placePageUrl } from '../domain/maps'
import type { Coordinates } from '../domain/place'
import { isComplete, parsePlusCode, type PlusCode } from '../domain/plusCode'
import { describeProblem, describeReading, type PlusCodeReading } from '../domain/plusCodeReading'
import { locate } from '../platform/location'
import { readPlusCode } from '../platform/plusCodes'
import { Icon, ICONS } from './Icon'
import { TextField } from './TextField'
import { TownChoice } from './TownChoice'

/** Smallest margin shown, because no phone is more precise. */
const MIN_MARGIN_METRES = 10

const PROBLEMS = {
  denied: 'Rincones no tiene permiso para ver tu ubicación. Revísalo en Ajustes > Privacidad y seguridad > Localización.',
  unavailable: 'No se ha podido encontrar tu ubicación. Inténtalo de nuevo o pega las coordenadas.',
}

interface LocationFieldProps {
  /** Which location it is. */
  label?: string
  /** Name of what is there, to look for it in Google Maps. */
  name: string
  /** Where the user is, if known. */
  position?: Coordinates
  /** Coordinates or a Plus Code, as the user writes them. A code is changed for its coordinates once it is read. */
  value: string
  error?: string
  onChange: (coordinates: string) => void
  locating: boolean
  onLocatingChange: (locating: boolean) => void
  /** Where the coordinates come from, or why there are none. */
  message: string
  onMessageChange: (message: string) => void
  /** A code has been read, so what was wrong no longer is. */
  onCodeRead: () => void
  onSearch: () => void
}

/** Location of a place: the current one, one found by name, or a pasted Plus Code or coordinates. */
export function LocationField(props: LocationFieldProps) {
  const { label = 'Ubicación', name, position, value, error, onChange, onCodeRead, onSearch } = props
  const { locating, onLocatingChange, message, onMessageChange } = props
  const latest = useRef(0)
  const pasted = useRef(false)
  // Whether what is being looked for is a code, and not the user.
  const [readingCode, setReadingCode] = useState(false)
  const [reading, setReading] = useState<PlusCodeReading>()

  // What the user does next wins over a position still being looked for.
  const stopLocating = () => {
    latest.current += 1
    onLocatingChange(false)
    setReadingCode(false)
  }

  const accept = (next: PlusCodeReading) => {
    setReading(next)
    onChange(formatCoordinates(next.location))
    onMessageChange(describeReading(next, position))
    onCodeRead()
  }

  const read = async (code: PlusCode) => {
    latest.current += 1
    const request = latest.current
    onLocatingChange(true)
    setReadingCode(true)
    onMessageChange('Leyendo el Plus Code...')
    const result = await readPlusCode(code, position, true)
    if (request !== latest.current) return
    onLocatingChange(false)
    setReadingCode(false)
    if ('problem' in result) onMessageChange(describeProblem(result))
    else accept(result)
  }

  const write = (text: string) => {
    stopLocating()
    onMessageChange('')
    setReading(undefined)
    onChange(text)
    // While it is written by hand, the town is still missing. A pasted code without it waits too.
    const code = pasted.current ? parsePlusCode(text) : undefined
    pasted.current = false
    if (code && (code.town || isComplete(code.code))) void read(code)
  }

  const leave = () => {
    pasted.current = false
    const code = parsePlusCode(value)
    if (code && !locating) void read(code)
  }

  const fillCurrent = async () => {
    latest.current += 1
    const request = latest.current
    onLocatingChange(true)
    onMessageChange('')
    setReading(undefined)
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
      placeholder="O pega un Plus Code o coordenadas"
      value={value}
      error={error}
      onChange={write}
      onPaste={() => { pasted.current = true }}
      onBlur={leave}
    >
      <button type="button" className="secondary locate" disabled={locating} onClick={() => { void fillCurrent() }}>
        <Icon path={ICONS.places} />
        {locating && !readingCode ? 'Buscando tu ubicación...' : 'Usar mi ubicación actual'}
      </button>
      <button type="button" className="secondary locate" onClick={() => { stopLocating(); onSearch() }}>
        <Icon path={ICONS.search} />
        Buscar por nombre
      </button>
      {name.trim() && (
        <a className="secondary locate" href={placePageUrl(name.trim())} target="_blank" rel="noreferrer">
          <Icon path={ICONS.search} />
          Buscar en Google Maps
        </a>
      )}
      <p className="hint" aria-live="polite">{message}</p>
      {reading && <TownChoice reading={reading} near={position} onChange={accept} />}
    </TextField>
  )
}
