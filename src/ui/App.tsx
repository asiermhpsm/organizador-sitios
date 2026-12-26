import { useState } from 'react'
import { findCountry } from '../domain/countries'
import { toDay } from '../domain/dates'
import type { OpenDraft } from '../domain/draft'
import { filterPlaces, NO_FILTERS } from '../domain/filters'
import { searchIdeas } from '../domain/idea'
import { filterIdeas, NO_IDEA_FILTERS } from '../domain/ideaFilters'
import type { Library } from '../domain/library'
import { searchPlaces } from '../domain/search'
import { ideasAmongPlaces, isIdea, type Found, type Spot } from '../domain/spot'
import { knownTags, sortByUse } from '../domain/tags'
import type { Zone } from '../domain/zone'
import { useBack } from '../platform/backGesture'
import { useUserLocation } from '../platform/location'
import { CategoriesScreen } from './CategoriesScreen'
import { CategoryFormScreen } from './CategoryFormScreen'
import { CountryScreen } from './CountryScreen'
import { DraftNotice } from './DraftNotice'
import { FiltersScreen } from './FiltersScreen'
import { HomeScreen } from './HomeScreen'
import { IdeaFiltersScreen } from './IdeaFiltersScreen'
import { IdeaFormScreen } from './IdeaFormScreen'
import { IdeaScreen } from './IdeaScreen'
import { IdeasScreen } from './IdeasScreen'
import { MapScreen, type MapState } from './MapScreen'
import { PlaceFormScreen } from './PlaceFormScreen'
import { PlaceListScreen } from './PlaceListScreen'
import { PlaceScreen } from './PlaceScreen'
import { PlacesScreen } from './PlacesScreen'
import { SettingsScreen } from './SettingsScreen'
import { ShareScreen } from './ShareScreen'
import { SpainScreen } from './SpainScreen'
import { TabBar, type TabId } from './TabBar'
import { TripFormScreen } from './TripFormScreen'
import { TripPlacesScreen } from './TripPlacesScreen'
import { TripScreen } from './TripScreen'
import { NEW_TRIPS_STATE, TripsScreen } from './TripsScreen'
import { UpdateNotice } from './UpdateNotice'
import { useLibrary } from './useLibrary'
import { ThumbnailsContext, useThumbnails } from './useThumbnails'
import { WorldMapScreen, type WorldMapState } from './WorldMapScreen'
import { ZoneScreen } from './ZoneScreen'

/** What is open over the tabs. `from` is what was open before, if it was not the tab. */
type Overlay =
  | { screen: 'filters' | 'ideaFilters' | 'categories' | 'home' | 'spain' | 'share' | 'zone' | 'placeList' }
  | { screen: 'add' | 'addIdea' | 'addTrip'; draft?: OpenDraft }
  | { screen: 'edit' | 'editIdea' | 'editTrip'; id: string; from?: Overlay; draft?: OpenDraft }
  | { screen: 'idea'; id: string }
  | { screen: 'place'; id: string; from?: Overlay }
  | { screen: 'category'; categoryId?: string }
  | { screen: 'worldMap'; state: WorldMapState }
  | { screen: 'country'; code: string; from?: Overlay }
  | { screen: 'trip' | 'tripPlaces'; id: string; from?: Overlay }

/** Returns what is behind a screen, where the user goes back. Undefined if it is the tab. */
function behind(overlay: Overlay): Overlay | undefined {
  switch (overlay.screen) {
    case 'edit': return { screen: 'place', id: overlay.id, from: overlay.from }
    case 'editIdea': return { screen: 'idea', id: overlay.id }
    case 'editTrip':
    case 'tripPlaces': return { screen: 'trip', id: overlay.id, from: overlay.from }
    case 'category': return { screen: 'categories' }
    default: return 'from' in overlay ? overlay.from : undefined
  }
}

/** Counts the screens that are open one over another. */
function countOpen(overlay?: Overlay): number {
  return overlay ? 1 + countOpen(behind(overlay)) : 0
}

/** The map as it opens. */
const NEW_MAP: MapState = { selected: [] }

const TITLES: Record<TabId, string> = { places: 'Sitios', trips: 'Viajes', ideas: 'Ideas', settings: 'Ajustes' }

/** What each tab reads, for when it cannot be read. */
const CONTENTS: Record<TabId, string> = {
  places: 'tus sitios', trips: 'tus viajes', ideas: 'tus ideas', settings: 'tus sitios',
}

/** The form that continues each kind of draft. */
const DRAFT_SCREENS = {
  place: { add: 'add', edit: 'edit' }, idea: { add: 'addIdea', edit: 'editIdea' }, trip: { add: 'addTrip', edit: 'editTrip' },
} as const

const ADD_SCREENS = { places: 'add', trips: 'addTrip', ideas: 'addIdea', settings: 'add' } as const

const EMPTY_LIBRARY: Library = { places: [], ideas: [], categories: [], trips: [], marks: [] }

/** Application shell: decides which screen is shown. */
export function App() {
  const library = useLibrary()
  const thumbnails = useThumbnails()
  const location = useUserLocation()
  const [tab, setTab] = useState<TabId>('places')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [ideaQuery, setIdeaQuery] = useState('')
  const [ideaFilters, setIdeaFilters] = useState(NO_IDEA_FILTERS)
  // Absent while the distances are from where the user is, as when the app opens.
  const [zone, setZone] = useState<Zone>()
  // Absent while the tab of places shows the list.
  const [map, setMap] = useState<MapState>()
  const [tripsState, setTripsState] = useState(NEW_TRIPS_STATE)
  const [requested, setOverlay] = useState<Overlay>()
  const { places, ideas, categories, trips, marks, home } = library && library !== 'error' ? library : EMPTY_LIBRARY
  const openId = requested && 'id' in requested ? requested.id : undefined
  const place = places.find(({ id }) => id === openId)
  const idea = ideas.find(({ id }) => id === openId)
  const trip = trips.find(({ id }) => id === openId)
  // A place, an idea or a trip that no longer exists shows the tabs instead.
  const overlay = place || idea || trip || (requested && !('id' in requested)) ? requested : undefined

  const searched = searchPlaces(places, categories, query)
  const found: Found = {
    ...filterPlaces(searched, categories, filters, toDay(new Date())),
    ideas: ideasAmongPlaces(searchIdeas(ideas, query), filters),
  }
  const foundIdeas = filterIdeas(searchIdeas(ideas, ideaQuery), ideaFilters)
  const nothingToPlace = places.length === 0 && !ideas.some((saved) => saved.location)

  const from = overlay && 'from' in overlay ? overlay.from : undefined
  const openPlace = (id: string, before?: Overlay) => { setOverlay({ screen: 'place', id, from: before }) }
  const openTrip = (id: string, before?: Overlay) => { setOverlay({ screen: 'trip', id, from: before }) }
  const openIdea = (id: string) => { setOverlay({ screen: 'idea', id }) }
  const openSpot = (spot: Spot) => { if (isIdea(spot)) openIdea(spot.id); else openPlace(spot.id) }
  const openFilters = () => { setOverlay({ screen: 'filters' }) }
  const openCategories = () => { setOverlay({ screen: 'categories' }) }
  const showAll = () => {
    setQuery('')
    setFilters(NO_FILTERS)
  }
  const showAllIdeas = () => {
    setIdeaQuery('')
    setIdeaFilters(NO_IDEA_FILTERS)
  }
  const showEverything = () => {
    showAll()
    showAllIdeas()
    setTripsState(NEW_TRIPS_STATE)
  }
  const closeOverlay = () => { setOverlay(undefined) }
  const goBack = () => {
    const next = requested && behind(requested)
    setOverlay(next)
    // It is a place of the list even when it was added from another tab.
    if (requested?.screen === 'place' && !next) setTab('places')
  }
  useBack(countOpen(requested), goBack)
  /** The map also starts again, around the new centre. */
  const changeZone = (chosen?: Zone) => {
    setZone(chosen)
    if (map) setMap(NEW_MAP)
  }
  const openPlaces = () => {
    setOverlay(undefined)
    setTab('places')
  }

  const resume = (draft: OpenDraft) => {
    const { add, edit } = DRAFT_SCREENS[draft.kind]
    setOverlay(draft.itemId ? { screen: edit, id: draft.itemId, from, draft } : { screen: add, draft })
  }
  /** In a page, only what was left of it. In the tabs, anything whose page still exists. */
  const renderNotice = (pageId?: string) => (
    <DraftNotice
      applies={({ itemId }) => (pageId
        ? itemId === pageId
        : !itemId || [...places, ...ideas, ...trips].some(({ id }) => id === itemId))}
      onResume={resume}
    />
  )
  const draft = overlay && 'draft' in overlay ? overlay.draft : undefined

  const renderScreen = () => {
    if (overlay?.screen === 'add' || overlay?.screen === 'edit') {
      return (
        <PlaceFormScreen
          place={place}
          draft={draft}
          categories={categories}
          knownTags={knownTags(places)}
          saved={{ places, onOpen: openPlace }}
          position={location.position}
          onCancel={goBack}
          onSaved={(id) => {
            // Otherwise the search or the filters could hide the new place.
            if (!place) showAll()
            openPlace(id, from)
          }}
          onDeleted={from ? () => { setOverlay(from) } : openPlaces}
        />
      )
    }
    if (place) {
      return (
        <PlaceScreen
          notice={renderNotice(place.id)}
          place={place}
          categories={categories}
          trips={trips}
          position={location.position}
          zone={from ? undefined : zone}
          backLabel={from ? 'Viaje' : map ? 'Mapa' : 'Sitios'}
          onBack={goBack}
          onEdit={() => { setOverlay({ screen: 'edit', id: place.id, from }) }}
          onOpenTrip={(id) => { openTrip(id, overlay) }}
        />
      )
    }
    if (overlay?.screen === 'addIdea' || overlay?.screen === 'editIdea') {
      return (
        <IdeaFormScreen
          idea={idea}
          draft={draft}
          knownRecipients={sortByUse(ideas.flatMap(({ recipients }) => recipients))}
          knownOccasions={sortByUse(ideas.flatMap(({ occasions }) => occasions))}
          position={location.position}
          onCancel={goBack}
          onSaved={(id) => {
            // Otherwise the search or the filters could hide the new idea.
            if (!idea) showAllIdeas()
            openIdea(id)
          }}
          onDeleted={closeOverlay}
        />
      )
    }
    if (idea) {
      return (
        <IdeaScreen
          notice={renderNotice(idea.id)}
          idea={idea}
          position={location.position}
          zone={tab === 'ideas' ? undefined : zone}
          backLabel={tab === 'ideas' ? 'Ideas' : map ? 'Mapa' : 'Sitios'}
          onBack={closeOverlay}
          onEdit={() => { setOverlay({ screen: 'editIdea', id: idea.id }) }}
        />
      )
    }
    if (overlay?.screen === 'addTrip') {
      return (
        <TripFormScreen
          draft={draft}
          position={location.position}
          onCancel={closeOverlay}
          onSaved={() => {
            // Otherwise the search could hide the new trip.
            setTripsState({ ...tripsState, part: 'trips', query: '' })
            closeOverlay()
          }}
          onDeleted={closeOverlay}
        />
      )
    }
    if (trip) {
      const openPage = () => { openTrip(trip.id, from) }
      if (overlay?.screen === 'editTrip') {
        return (
          <TripFormScreen
            trip={trip}
            draft={draft}
            position={location.position}
            onCancel={openPage}
            onSaved={openPage}
            onDeleted={() => { setOverlay(from) }}
          />
        )
      }
      if (overlay?.screen === 'tripPlaces') {
        return <TripPlacesScreen trip={trip} places={places} categories={categories} onClose={openPage} />
      }
      return (
        <TripScreen
          notice={renderNotice(trip.id)}
          trip={trip}
          places={places}
          categories={categories}
          backLabel={from?.screen === 'place' ? 'Sitio' : from?.screen === 'country' ? 'País' : 'Viajes'}
          onBack={goBack}
          onEdit={() => { setOverlay({ screen: 'editTrip', id: trip.id, from }) }}
          onOpenPlace={(id) => { openPlace(id, overlay) }}
          onChoosePlaces={() => { setOverlay({ screen: 'tripPlaces', id: trip.id, from }) }}
        />
      )
    }
    if (overlay?.screen === 'home') return <HomeScreen onClose={closeOverlay} />
    if (overlay?.screen === 'zone') {
      return (
        <ZoneScreen
          position={location.position}
          onChoose={(chosen) => {
            changeZone(chosen)
            closeOverlay()
          }}
          onClose={closeOverlay}
        />
      )
    }
    if (overlay?.screen === 'spain') return <SpainScreen trips={trips} marks={marks} onBack={closeOverlay} />
    if (overlay?.screen === 'share') return <ShareScreen trips={trips} marks={marks} onClose={closeOverlay} />
    if (overlay?.screen === 'worldMap') {
      return (
        <WorldMapScreen
          trips={trips}
          marks={marks}
          state={overlay.state}
          onOpen={(code, state) => { setOverlay({ screen: 'country', code, from: { screen: 'worldMap', state } }) }}
          onClose={closeOverlay}
        />
      )
    }
    const country = overlay?.screen === 'country' && findCountry(overlay.code)
    if (country) {
      return (
        <CountryScreen
          country={country}
          trips={trips}
          marks={marks}
          backLabel={from ? 'Mapa' : 'Países'}
          onBack={goBack}
          onOpenTrip={({ id }) => { openTrip(id, overlay) }}
        />
      )
    }
    if (overlay?.screen === 'ideaFilters') {
      return (
        <IdeaFiltersScreen
          ideas={ideas}
          filters={ideaFilters}
          onChange={setIdeaFilters}
          found={foundIdeas}
          onClose={closeOverlay}
        />
      )
    }
    if (overlay?.screen === 'filters') {
      return (
        <FiltersScreen
          places={searched}
          categories={categories}
          filters={filters}
          onChange={setFilters}
          found={found}
          onClose={openPlaces}
        />
      )
    }
    if (overlay?.screen === 'placeList') {
      return <PlaceListScreen places={places} categories={categories} onBack={closeOverlay} />
    }
    if (overlay?.screen === 'categories') {
      return (
        <CategoriesScreen
          categories={categories}
          onBack={closeOverlay}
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
    if (library === 'error') {
      return (
        <main>
          <h1>{TITLES[tab]}</h1>
          <p role="alert">
            {`No se han podido leer ${CONTENTS[tab]}. Cierra la app y vuelve a abrirla.`}
          </p>
        </main>
      )
    }
    if (!library) return undefined
    if (tab === 'settings') {
      return (
        <SettingsScreen
          library={library}
          onOpenCategories={openCategories}
          onOpenPlaceList={() => { setOverlay({ screen: 'placeList' }) }}
          onRestored={showEverything}
        />
      )
    }
    if (tab === 'trips') {
      return (
        <TripsScreen
          notice={renderNotice()}
          trips={trips}
          marks={marks}
          home={home}
          state={tripsState}
          onStateChange={(change) => { setTripsState((current) => ({ ...current, ...change })) }}
          onOpenTrip={(id) => { openTrip(id) }}
          onOpenCountry={(code) => { setOverlay({ screen: 'country', code }) }}
          onOpenMap={() => { setOverlay({ screen: 'worldMap', state: {} }) }}
          onChooseHome={() => { setOverlay({ screen: 'home' }) }}
          onOpenSpain={() => { setOverlay({ screen: 'spain' }) }}
          onShare={() => { setOverlay({ screen: 'share' }) }}
        />
      )
    }
    if (tab === 'ideas') {
      return (
        <IdeasScreen
          notice={renderNotice()}
          empty={ideas.length === 0}
          found={foundIdeas}
          position={location.position}
          query={ideaQuery}
          onQueryChange={setIdeaQuery}
          filters={ideaFilters}
          onOpenFilters={() => { setOverlay({ screen: 'ideaFilters' }) }}
          onOpen={({ id }) => { openIdea(id) }}
        />
      )
    }
    if (map) {
      return (
        <MapScreen
          notice={renderNotice()}
          categories={categories}
          found={found}
          empty={nothingToPlace}
          location={location}
          zone={zone}
          onLeaveZone={() => { changeZone() }}
          query={query}
          filters={filters}
          state={map}
          onStateChange={(change) => { setMap((current) => ({ ...NEW_MAP, ...current, ...change })) }}
          onOpenFilters={openFilters}
          onOpenList={() => { setMap(undefined) }}
          onOpen={openSpot}
        />
      )
    }
    return (
      <PlacesScreen
        notice={renderNotice()}
        categories={categories}
        found={found}
        empty={nothingToPlace}
        location={location}
        zone={zone}
        onChooseZone={() => { setOverlay({ screen: 'zone' }) }}
        onLeaveZone={() => { changeZone() }}
        query={query}
        onQueryChange={setQuery}
        filters={filters}
        onFiltersChange={setFilters}
        onOpenFilters={openFilters}
        onOpen={openSpot}
        onOpenMap={() => { setMap(NEW_MAP) }}
      />
    )
  }

  const writing = overlay
    && ['add', 'edit', 'addIdea', 'editIdea', 'category', 'addTrip', 'editTrip', 'tripPlaces'].includes(overlay.screen)
  return (
    <div className="app">
      <div className="screen">
        <ThumbnailsContext value={thumbnails}>{renderScreen()}</ThumbnailsContext>
      </div>
      <UpdateNotice busy={writing ?? false} />
      {!overlay && (
        <TabBar
          current={tab}
          onChange={setTab}
          onAdd={() => { setOverlay({ screen: ADD_SCREENS[tab] }) }}
        />
      )}
    </div>
  )
}
