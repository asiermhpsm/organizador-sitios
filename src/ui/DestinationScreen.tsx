import { useState, type ReactNode } from 'react'
import { describeDestination, searchDestinations, type Destination, type ListedCity } from '../domain/cities'
import { SearchBox } from './SearchBox'

interface DestinationScreenProps {
  /** Every city, `error` if the list could not be read, and absent while it is read. */
  cities?: ListedCity[] | 'error'
  /** What the trip already has. */
  chosen: ReactNode
  onAdd: (destination: Destination) => void
  /** Looks for a small town on the Internet. */
  onSearchTown: (text: string) => void
  onDone: () => void
}

/** Looks for the cities and countries of a trip, one after another. */
export function DestinationScreen({ cities, chosen, onAdd, onSearchTown, onDone }: DestinationScreenProps) {
  const [text, setText] = useState('')
  const results = searchDestinations(Array.isArray(cities) ? cities : [], text)

  const describe = () => {
    if (cities === 'error') return 'No se ha podido abrir la lista de ciudades. Puedes añadir países.'
    if (!cities) return 'Abriendo la lista de ciudades...'
    return text.trim() && results.length === 0 ? 'No está en la lista.' : ''
  }

  return (
    <>
      <header className="top-bar form-bar">
        <span />
        <h1>Dónde</h1>
        <button type="button" onClick={onDone}>Hecho</button>
      </header>
      <main className="stack destinations">
        <SearchBox label="Ciudad o país" value={text} onChange={setText} autoFocus />
        {chosen}
        <p className="hint" aria-live="polite">{describe()}</p>
        {results.length > 0 && (
          <div className="place-list search-results">
            <ul>
              {results.map((destination, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => {
                      onAdd(destination)
                      setText('')
                    }}
                  >
                    <span className="row">
                      <span className="row-text">
                        <strong>{'city' in destination ? destination.city.name : destination.country.name}</strong>
                        <span>{describeDestination(destination)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {text.trim() && (
          <button type="button" className="link" onClick={() => { onSearchTown(text.trim()) }}>
            No está: buscar un pueblo por internet
          </button>
        )}
      </main>
    </>
  )
}
