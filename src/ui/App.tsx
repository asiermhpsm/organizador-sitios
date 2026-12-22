import { useState } from 'react'
import { knownTags } from '../domain/tags'
import { useUserLocation } from '../platform/location'
import { Icon, ICONS } from './Icon'
import { PlaceFormScreen } from './PlaceFormScreen'
import { PlaceScreen } from './PlaceScreen'
import { PlacesScreen } from './PlacesScreen'
import { TabBar, type TabId } from './TabBar'
import { UpdateNotice } from './UpdateNotice'
import { useLibrary, type Library } from './useLibrary'

/** What is open over the tabs. */
type Overlay = { screen: 'add' | 'map' } | { screen: 'place' | 'edit'; id: string }

const COMING_SOON: Record<Exclude<TabId, 'places'>, { title: string; text: string }> = {
  ideas: { title: 'Ideas', text: 'Próximamente: regalos y webs que quieras recordar.' },
  settings: { title: 'Ajustes', text: 'Próximamente: categorías y copias de seguridad.' },
}

const EMPTY_LIBRARY: Library = { places: [], categories: [] }

/** Application shell: decides which screen is shown. */
export function App() {
  const library = useLibrary()
  const location = useUserLocation()
  const [tab, setTab] = useState<TabId>('places')
  const [query, setQuery] = useState('')
  const [requested, setOverlay] = useState<Overlay>()
  const { places, categories } = library && library !== 'error' ? library : EMPTY_LIBRARY
  const place = requested && 'id' in requested ? places.find(({ id }) => id === requested.id) : undefined
  // A place that no longer exists shows the tabs instead.
  const overlay = place || (requested && !('id' in requested)) ? requested : undefined

  const openPlace = (id: string) => { setOverlay({ screen: 'place', id }) }
  const openList = () => {
    setOverlay(undefined)
    setTab('places')
  }

  const renderScreen = () => {
    if (overlay?.screen === 'add' || overlay?.screen === 'edit') {
      return (
        <PlaceFormScreen
          place={place}
          categories={categories}
          knownTags={knownTags(places)}
          onCancel={() => { if (place) openPlace(place.id); else setOverlay(undefined) }}
          onSaved={(id) => {
            // Otherwise the search could hide the new place.
            if (!place) setQuery('')
            openPlace(id)
          }}
          onDeleted={openList}
        />
      )
    }
    if (place) {
      return (
        <PlaceScreen
          place={place}
          categories={categories}
          position={location.position}
          onBack={openList}
          onEdit={() => { setOverlay({ screen: 'edit', id: place.id }) }}
        />
      )
    }
    if (overlay) {
      return (
        <>
          <header className="top-bar">
            <button type="button" className="back" onClick={openList}>
              <Icon path={ICONS.back} />
              Sitios
            </button>
          </header>
          <main className="stack">
            <h1>Mapa</h1>
            <p>Próximamente: tus sitios en un mapa.</p>
          </main>
        </>
      )
    }
    if (tab !== 'places') {
      return (
        <main>
          <h1>{COMING_SOON[tab].title}</h1>
          <p>{COMING_SOON[tab].text}</p>
        </main>
      )
    }
    if (library === 'error') {
      return (
        <main>
          <h1>Sitios</h1>
          <p role="alert">No se han podido leer tus sitios. Cierra la app y vuelve a abrirla.</p>
        </main>
      )
    }
    return library && (
      <PlacesScreen
        library={library}
        location={location}
        query={query}
        onQueryChange={setQuery}
        onOpen={openPlace}
        onOpenMap={() => { setOverlay({ screen: 'map' }) }}
      />
    )
  }

  const writing = overlay?.screen === 'add' || overlay?.screen === 'edit'
  return (
    <div className="app">
      <div className="screen">{renderScreen()}</div>
      <UpdateNotice busy={writing} />
      {!overlay && <TabBar current={tab} onChange={setTab} onAdd={() => { setOverlay({ screen: 'add' }) }} />}
    </div>
  )
}
