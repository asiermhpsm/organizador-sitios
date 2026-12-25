import { useState } from 'react'
import type { Coordinates } from '../domain/place'
import { changeTown, describeProblem, type PlusCodeReading } from '../domain/plusCodeReading'
import { searchTown } from '../platform/plusCodes'

interface TownChoiceProps {
  reading: PlusCodeReading
  /** Where the user is or has been, if known. */
  near?: Coordinates
  onChange: (reading: PlusCodeReading) => void
}

/** Lets correct the town with which a Plus Code was read, because several can have the same name. */
export function TownChoice({ reading, near, onChange }: TownChoiceProps) {
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [message, setMessage] = useState('')
  const { written, towns, canSearch } = reading
  const [current, ...others] = towns
  if (!written || (others.length === 0 && !canSearch && !message)) return null

  const search = async () => {
    setSearching(true)
    setMessage('Buscando...')
    const result = await searchTown(written, near)
    setSearching(false)
    if ('problem' in result) {
      setMessage(describeProblem(result))
      return
    }
    setMessage('')
    onChange({ ...reading, towns: [current, ...result.towns], canSearch: false })
  }

  return (
    <>
      <button type="button" className="link" aria-expanded={open} onClick={() => { setOpen(!open) }}>
        Cambiar de ciudad
      </button>
      {open && (
        <>
          {others.length > 0 && (
            <div className="place-list search-results">
              <ul>
                {others.map((town, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      disabled={searching}
                      onClick={() => {
                        setOpen(false)
                        onChange(changeTown(reading, town))
                      }}
                    >
                      <span className="row"><span className="row-text"><strong>{town.label}</strong></span></span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {canSearch && (
            <button type="button" className="link" disabled={searching} onClick={() => { void search() }}>
              Buscar otra por internet
            </button>
          )}
          <p className="hint" aria-live="polite">{message}</p>
        </>
      )}
    </>
  )
}
