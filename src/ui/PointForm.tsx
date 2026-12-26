import { useState, type SyntheticEvent } from 'react'
import { countryName } from '../domain/countries'
import type { Coordinates } from '../domain/place'
import { nameReading, type PlusCodeReading } from '../domain/plusCodeReading'
import { TextField } from './TextField'
import { TownChoice } from './TownChoice'

/** A point of a trip that has no name yet. */
export interface TripPoint {
  location: Coordinates
  /** Code of the country where it is. */
  country: string
  /** The Plus Code where it comes from. Absent if it comes from its coordinates. */
  reading?: PlusCodeReading
}

interface PointFormProps {
  point: TripPoint
  /** What the user has looked for before, which is probably its name. */
  initialName: string
  /** Where the user has been, if known. */
  near?: Coordinates
  /** The Plus Code is of another town. */
  onTownChange: (reading: PlusCodeReading) => void
  onAdd: (name: string) => void
}

/** Asks for the name of a place of a trip, because its Plus Code or its coordinates only say where it is. */
export function PointForm({ point: { country, reading }, initialName, near, onTownChange, onAdd }: PointFormProps) {
  const [name, setName] = useState(initialName)

  const add = (event: SyntheticEvent) => {
    event.preventDefault()
    if (name.trim()) onAdd(name.trim())
  }

  return (
    <form className="code-place" onSubmit={add}>
      <div>
        <div className="location-card">
          <p className="location-row" role="status">
            <span className="row-text">
              <span>{reading ? nameReading(reading) : 'Coordenadas'}</span>
              {' '}
              <span>País: {countryName(country)}</span>
            </span>
          </p>
        </div>
        {reading && (
          <div className="location-advice">
            <TownChoice reading={reading} near={near} onChange={onTownChange} />
            <p className="hint">Si el país es otro, escríbelo detrás del código y vuelve a buscar.</p>
          </div>
        )}
      </div>
      <TextField label="Nombre del lugar" placeholder="Como quieras llamarlo" value={name} onChange={setName} />
      <button type="submit" className="primary" disabled={!name.trim()}>Añadir al viaje</button>
    </form>
  )
}
