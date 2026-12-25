import { useState, type SyntheticEvent } from 'react'
import { countryName } from '../domain/countries'
import type { FoundPlace } from '../domain/geocoding'
import type { Coordinates } from '../domain/place'
import { describeReading, type PlusCodeReading } from '../domain/plusCodeReading'
import { TextField } from './TextField'
import { TownChoice } from './TownChoice'

/** A Plus Code that has been read, with the code of the country where it is. */
export interface CodePlace {
  reading: PlusCodeReading
  country: string
}

interface CodePlaceFormProps {
  place: CodePlace
  /** Where the user has been, if known. */
  near?: Coordinates
  onChange: (reading: PlusCodeReading) => void
  onAdd: (place: FoundPlace) => void
}

/** Asks for the name of a place of a trip, because its Plus Code only says where it is. */
export function CodePlaceForm({ place: { reading, country }, near, onChange, onAdd }: CodePlaceFormProps) {
  const [name, setName] = useState('')

  const add = (event: SyntheticEvent) => {
    event.preventDefault()
    onAdd({ name: name.trim(), address: '', location: reading.location, country })
  }

  return (
    <form className="code-place" onSubmit={add}>
      <div>
        <p className="hint" role="status">{describeReading(reading)}</p>
        <TownChoice reading={reading} near={near} onChange={onChange} />
      </div>
      <TextField label="Nombre del lugar" placeholder="Como quieras llamarlo" value={name} onChange={setName} />
      <p className="hint">País: {countryName(country)}. Si no es ese, escríbelo detrás del código y vuelve a buscar.</p>
      <button type="submit" className="primary" disabled={!name.trim()}>Añadir al viaje</button>
    </form>
  )
}
