import { useState } from 'react'
import { formatCoordinates } from '../domain/coordinates'
import { describeLocation } from '../domain/describe'
import type { Coordinates } from '../domain/place'
import {
  addLocation, openLocation, removeLocation, removeOpenLocation, type LocationsForm,
} from '../domain/locationForm'
import { Icon, ICONS } from './Icon'
import { LocationField } from './LocationField'
import { TextField } from './TextField'

interface LocationsFieldProps {
  form: LocationsForm
  /** Name of the place, to look for it in Google Maps. */
  name: string
  /** Where the user is, if known. */
  position?: Coordinates
  onChange: (changes: Partial<LocationsForm>) => void
  /** Why the location being written is wrong. */
  error?: string
  onErrorChange: (error?: string) => void
  locating: boolean
  onLocatingChange: (locating: boolean) => void
  message: string
  onMessageChange: (message: string) => void
  onSearch: () => void
}

/** Locations of a place. With several, only the one being written is open, and the others are a row each. */
export function LocationsField(props: LocationsFieldProps) {
  const { form, onChange, error, onErrorChange, locating, message, onMessageChange, ...field } = props
  const { coordinates, label, closed, openAt } = form
  // Counts the changes of location, to start each one without what remained of the others.
  const [turn, setTurn] = useState(0)

  const move = (next: LocationsForm | { error: string }) => {
    if ('error' in next) {
      onErrorChange(next.error)
      return
    }
    onErrorChange(undefined)
    onMessageChange('')
    setTurn(turn + 1)
    onChange(next)
  }

  return (
    <>
      {closed.length > 0 && (
        <section className="field locations">
          <h2>Ubicaciones</h2>
          <ul>
            {closed.map((location) => {
              const name = describeLocation(location)
              const coords = formatCoordinates(location)
              return (
                <li key={coords}>
                  <button
                    type="button"
                    className="row-text"
                    aria-label={`Cambiar ${name}${location.label ? ` ${coords}` : ''}`}
                    disabled={locating}
                    onClick={() => { move(openLocation(form, location)) }}
                  >
                    <span>{name}</span>
                    {' '}
                    {location.label && <span>{coords}</span>}
                  </button>
                  <button
                    type="button"
                    aria-label={`Quitar ${name}`}
                    disabled={locating}
                    onClick={() => { onChange(removeLocation(form, location)) }}
                  >
                    Quitar
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {openAt !== undefined && (
        <div className="open-location">
          <LocationField
            {...field}
            key={turn}
            label={closed.length > 0 ? `Ubicación ${String(openAt + 1)}` : 'Ubicación'}
            value={coordinates}
            error={error}
            onChange={(written) => { onChange({ coordinates: written }) }}
            locating={locating}
            message={message}
            onMessageChange={onMessageChange}
            onCodeRead={() => { if (error) onErrorChange(undefined) }}
          />
          {closed.length > 0 && (
            <button
              type="button"
              aria-label={`Quitar la ubicación ${String(openAt + 1)}`}
              disabled={locating}
              onClick={() => { move(removeOpenLocation(form)) }}
            >
              Quitar
            </button>
          )}
        </div>
      )}
      {openAt !== undefined && coordinates.trim() && (
        <TextField
          label="Zona o dirección"
          placeholder="Opcional. Ejemplo: Sol"
          value={label}
          onChange={(written) => { onChange({ label: written }) }}
        />
      )}
      {(openAt === undefined || coordinates.trim()) && (
        <button type="button" className="add-location" disabled={locating} onClick={() => { move(addLocation(form)) }}>
          <Icon path={ICONS.add} />
          Añadir otra ubicación
        </button>
      )}
    </>
  )
}
