import { useState, type ReactNode } from 'react'
import { describeDestination, searchDestinations, type Destination, type ListedCity } from '../domain/cities'
import { SearchBox } from './SearchBox'

interface DestinationScreenProps {
  /** Every city, `error` if the list could not be read, and absent while it is read. */
  cities?: ListedCity[] | 'error'
  /** Whether only a city can be chosen: the one where the user lives. */
  onlyCities?: boolean
  /** What the trip already has. */
  chosen: ReactNode
  onAdd: (destination: Destination) => void
  /** Looks for a small town, or another place of a trip, on the Internet. */
  onSearchTown: (text: string) => void
  onDone: () => void
}

/** Looks for the cities and countries of a trip, one after another, or for the city where the user lives. */
export function DestinationScreen(props: DestinationScreenProps) {
  const { cities, onlyCities, chosen, onAdd, onSearchTown, onDone } = props
  const [text, setText] = useState('')
  const results = searchDestinations(Array.isArray(cities) ? cities : [], text, onlyCities ? [] : undefined)

  const describe = () => {
    if (cities === 'error') {
      return `No se ha podido abrir la lista de ciudades. ${onlyCities ? 'Inténtalo más tarde.' : 'Puedes añadir países.'}`
    }
    if (!cities) return 'Abriendo la lista de ciudades...'
    return text.trim() && results.length === 0 ? 'No está en la lista.' : ''
  }

  return (
    <>
      <header className="top-bar form-bar">
        {onlyCities ? <button type="button" onClick={onDone}>Cancelar</button> : <span />}
        <h1>{onlyCities ? 'Tu ciudad' : 'Dónde'}</h1>
        {onlyCities ? <span /> : <button type="button" onClick={onDone}>Hecho</button>}
      </header>
      <main className="stack destinations">
        <SearchBox label={onlyCities ? 'Ciudad' : 'Ciudad o país'} value={text} onChange={setText} autoFocus />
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
            {onlyCities ? 'No está: buscar un pueblo por internet' : 'No está: buscar por internet o con un Plus Code'}
          </button>
        )}
      </main>
    </>
  )
}
