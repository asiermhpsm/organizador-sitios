import { useState } from 'react'
import { toDay } from '../domain/dates'
import { filterPlaces, NO_FILTERS } from '../domain/filters'
import type { Library } from '../domain/library'
import { searchPlaces } from '../domain/search'
import { knownTags } from '../domain/tags'
import { useUserLocation } from '../platform/location'
import { CategoriesScreen } from './CategoriesScreen'
import { CategoryFormScreen } from './CategoryFormScreen'
import { FiltersScreen } from './FiltersScreen'
import { MapScreen, type MapState } from './MapScreen'
import { PlaceFormScreen } from './PlaceFormScreen'
import { PlaceScreen } from './PlaceScreen'
import { PlacesScreen } from './PlacesScreen'
import { SettingsScreen } from './SettingsScreen'
import { TabBar, type TabId } from './TabBar'
import { UpdateNotice } from './UpdateNotice'
import { useLibrary } from './useLibrary'

/** What is open over the tabs. */
type Overlay =
  | { screen: 'add' | 'filters' | 'categories' }
  | { screen: 'place' | 'edit'; id: string }
  | { screen: 'category'; categoryId?: string }

/** The map as it opens. */
const NEW_MAP: MapState = { selected: [] }

const EMPTY_LIBRARY: Library = { places: [], categories: [] }

/** Application shell: decides which screen is shown. */
export function App() {
  const library = useLibrary()
  const location = useUserLocation()
  const [tab, setTab] = useState<TabId>('places')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(NO_FILTERS)
  // Absent while the tab of places shows the list.
  const [map, setMap] = useState<MapState>()
  const [requested, setOverlay] = useState<Overlay>()
  const { places, categories } = library && library !== 'error' ? library : EMPTY_LIBRARY
  const place = requested && 'id' in requested ? places.find(({ id }) => id === requested.id) : undefined
  // A place that no longer exists shows the tabs instead.
  const overlay = place || (requested && !('id' in requested)) ? requested : undefined

  const found = filterPlaces(searchPlaces(places, categories, query), categories, filters, toDay(new Date()))

  const openPlace = (id: string) => { setOverlay({ screen: 'place', id }) }
  const openFilters = () => { setOverlay({ screen: 'filters' }) }
  const openCategories = () => { setOverlay({ screen: 'categories' }) }
  const showAll = () => {
    setQuery('')
    setFilters(NO_FILTERS)
  }
  const openPlaces = () => {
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
          position={location.position}
          onCancel={() => { if (place) openPlace(place.id); else setOverlay(undefined) }}
          onSaved={(id) => {
            // Otherwise the search or the filters could hide the new place.
            if (!place) showAll()
            openPlace(id)
          }}
          onDeleted={openPlaces}
        />
      )
    }
    if (place) {
      return (
        <PlaceScreen
          place={place}
          categories={categories}
          position={location.position}
          backLabel={map ? 'Mapa' : 'Sitios'}
          onBack={openPlaces}
          onEdit={() => { setOverlay({ screen: 'edit', id: place.id }) }}
        />
      )
    }
    if (overlay?.screen === 'filters') {
      return (
        <FiltersScreen
          places={places}
          categories={categories}
          filters={filters}
          onChange={setFilters}
          found={found}
          onClose={openPlaces}
        />
      )
    }
    if (overlay?.screen === 'categories') {
      return (
        <CategoriesScreen
          categories={categories}
          onBack={() => { setOverlay(undefined) }}
          onAdd={() => { setOverlay({ screen: 'category' }) }}
          onOpen={(categoryId) => { setOverlay({ screen: 'category', categoryId }) }}
        />
      )
    }
    if (overlay?.screen === 'category') {
      return (
        <CategoryFormScreen
          category={categories.find(({ id }) => id === overlay.categoryId)}
          library={{ places, categories }}
          onClose={openCategories}
          onDeleted={(deleted) => {
            setFilters({ ...filters, categories: filters.categories.filter((id) => id !== deleted) })
            openCategories()
          }}
        />
      )
    }
    if (tab === 'ideas') {
      return (
        <main>
          <h1>Ideas</h1>
          <p>Próximamente: regalos y webs que quieras recordar.</p>
        </main>
      )
    }
    if (library === 'error') {
      return (
        <main>
          <h1>{tab === 'settings' ? 'Ajustes' : 'Sitios'}</h1>
          <p role="alert">No se han podido leer tus sitios. Cierra la app y vuelve a abrirla.</p>
        </main>
      )
    }
    if (!library) return undefined
    if (tab === 'settings') {
      return <SettingsScreen library={library} onOpenCategories={openCategories} onRestored={showAll} />
    }
    if (map) {
      return (
        <MapScreen
          categories={categories}
          found={found}
          empty={places.length === 0}
          location={location}
          query={query}
          filters={filters}
          state={map}
          onStateChange={(change) => { setMap((current) => ({ ...NEW_MAP, ...current, ...change })) }}
          onOpenFilters={openFilters}
          onOpenList={() => { setMap(undefined) }}
          onOpen={openPlace}
        />
      )
    }
    return (
      <PlacesScreen
        library={library}
        found={found}
        location={location}
        query={query}
        onQueryChange={setQuery}
        filters={filters}
        onFiltersChange={setFilters}
        onOpenFilters={openFilters}
        onOpen={openPlace}
        onOpenMap={() => { setMap(NEW_MAP) }}
      />
    )
  }

  const writing = overlay?.screen === 'add' || overlay?.screen === 'edit' || overlay?.screen === 'category'
  return (
    <div className="app">
      <div className="screen">{renderScreen()}</div>
      <UpdateNotice busy={writing} />
      {!overlay && <TabBar current={tab} onChange={setTab} onAdd={() => { setOverlay({ screen: 'add' }) }} />}
    </div>
  )
}
