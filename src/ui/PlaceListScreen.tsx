import { useState } from 'react'
import type { Category } from '../domain/category'
import { toDay } from '../domain/dates'
import { countPlaces } from '../domain/describe'
import { countFilters, filterPlaces, NO_FILTERS } from '../domain/filters'
import type { Place } from '../domain/place'
import { writePlaceList } from '../domain/placeList'
import { useBack } from '../platform/backGesture'
import { saveFile } from '../platform/files'
import { FiltersScreen } from './FiltersScreen'
import { Icon, ICONS } from './Icon'
import { useAction } from './useAction'

/** Tells the programs that read the file how its accents are written. */
const UTF8_MARK = '\uFEFF'

interface PlaceListScreenProps {
  places: Place[]
  categories: Category[]
  onBack: () => void
}

/** Creates a text file with the places, to ask an AI about them. Its filters are not those of the list. */
export function PlaceListScreen({ places, categories, onBack }: PlaceListScreenProps) {
  const [filters, setFilters] = useState(NO_FILTERS)
  const [filtering, setFiltering] = useState(false)
  const [message, setMessage] = useState('')
  const { run, working, failure } = useAction()
  const closeFilters = () => { setFiltering(false) }
  useBack(filtering ? 1 : 0, closeFilters)
  const { matching, unknown } = filterPlaces(places, categories, filters, toDay(new Date()))
  const chosenFilters = countFilters(filters)

  if (filtering) {
    return (
      <FiltersScreen
        places={places}
        categories={categories}
        filters={filters}
        onChange={setFilters}
        found={{ matching, unknown, ideas: [] }}
        onClose={closeFilters}
      />
    )
  }

  const save = () => {
    const now = new Date()
    const content = UTF8_MARK + writePlaceList(matching, categories, now)
    const file = new File([content], `rincones-lista-${toDay(now)}.txt`, { type: 'text/plain' })
    setMessage('')
    void run(async () => {
      if (await saveFile(file)) setMessage(`Lista creada con ${countPlaces(matching.length)}.`)
    }, 'No se ha podido crear la lista. Inténtalo de nuevo.')
  }

  return (
    <>
      <header className="top-bar">
        <button type="button" className="back" onClick={onBack}>
          <Icon path={ICONS.back} />
          Ajustes
        </button>
      </header>
      <main className="stack">
        <h1>Lista para la IA</h1>
        <p className="hint">
          Un archivo de texto con tus sitios, para dárselo a una IA y preguntarle. Lleva todos sus datos, también tus
          notas y las direcciones. No lleva fotos, ideas, viajes ni dónde estás.
        </p>
        <section className="field">
          <h2>Sitios que lleva</h2>
          <p>{chosenFilters > 0 ? `${String(matching.length)} de ${countPlaces(places.length)}` : countPlaces(places.length)}</p>
          {unknown.length > 0 && (
            <p className="hint">{`Sin incluir: ${countPlaces(unknown.length)} sin dato para estos filtros.`}</p>
          )}
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setMessage('')
              setFiltering(true)
            }}
          >
            {chosenFilters > 0 ? `Filtros (${String(chosenFilters)})` : 'Filtros'}
          </button>
        </section>
        <button type="button" className="primary" disabled={matching.length === 0 || working} onClick={save}>
          Crear la lista
        </button>
        {failure && <p role="alert" className="error">{failure}</p>}
        <p role="status" className="hint">{message}</p>
      </main>
    </>
  )
}
