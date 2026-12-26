import { useEffect, useId, useRef, useState } from 'react'
import { addLocations, addPlace, deletePlace, updatePlace } from '../data/places'
import { CUISINE_CATEGORY_ID, ROUTE_CATEGORY_ID, type Category } from '../domain/category'
import type { OpenDraft } from '../domain/draft'
import { findSimilar } from '../domain/duplicates'
import { suggestCategory } from '../domain/foundKind'
import { isSamePoint, readLocationText } from '../domain/locationText'
import type { Coordinates, Place } from '../domain/place'
import {
  EMPTY_FORM, hasMoreThanName, parseForm, toForm, upgradePlaceForm, type PlaceForm, type PlaceFormErrors,
} from '../domain/placeForm'
import { nameReading } from '../domain/plusCodeReading'
import { addTag } from '../domain/tags'
import { useBack } from '../platform/backGesture'
import { CategoryChoice } from './CategoryChoice'
import { Choices, Stars, VisitedChoice } from './Choices'
import { Icon, ICONS } from './Icon'
import { LocationScreen, type ChosenLocation, type LocationSearch } from './LocationScreen'
import { DIFFICULTY_OPTIONS, PRICE_OPTIONS, SETTING_OPTIONS } from './options'
import { PhotoField } from './PhotoField'
import { AddLocation, PlaceLocations, type LocationNote } from './PlaceLocations'
import { SimilarPlaces } from './SimilarPlaces'
import { TagInput } from './TagInput'
import { TextField } from './TextField'
import { useAction } from './useAction'
import { useDraft, useStart } from './useDraft'
import { usePhotoDraft } from './usePhotoDraft'

const BOOKING_OPTIONS = [{ value: true, label: 'Sí' }, { value: false, label: 'No' }]

/**
 * What is open: the search with which a new place starts, its data, or the search of the location that is in that
 * position. They are one over another.
 */
type Step = { screen: 'start' | 'location'; at: number; search: LocationSearch } | { screen: 'data' }

/** What the app has written in a new place, and can be changed for something better. */
interface Automatic {
  name?: string
  categoryId?: string
  /** The name with which the user went to Google Maps, for when they come back with a code. */
  asked?: string
}

interface PlaceFormScreenProps {
  /** Place to edit; without it, a new one is added. */
  place?: Place
  /** What was left written in this form, to continue it. */
  draft?: OpenDraft
  categories: Category[]
  knownTags: string[]
  /** Places already saved, to warn when a new one looks like any of them, and how to open one. */
  saved?: { places: Place[]; onOpen: (id: string) => void }
  /** Where the user is, if known. */
  position?: Coordinates
  onCancel: () => void
  onSaved: (id: string) => void
  onDeleted: () => void
}

/** Screen to add or edit a place. To add it, the first thing is to find it. */
export function PlaceFormScreen(props: PlaceFormScreenProps) {
  const { place, draft, categories, knownTags, saved, position, onCancel, onSaved, onDeleted } = props
  const { before, now } = useStart(() => (place ? toForm(place) : EMPTY_FORM), place?.photos, draft && {
    ...draft, before: upgradePlaceForm(draft.before), written: upgradePlaceForm(draft.written),
  })
  const [form, setForm] = useState<PlaceForm>(() => {
    const isLost = draft && !categories.some(({ id }) => id === now.form.categoryId)
    // The category was deleted while the draft was waiting.
    return isLost ? { ...now.form, categoryId: undefined } : now.form
  })
  const [tagText, setTagText] = useState(now.texts.tag ?? '')
  // With everything that was left written at sight.
  const [expanded, setExpanded] = useState(place !== undefined || draft !== undefined)
  const [errors, setErrors] = useState<PlaceFormErrors>({})
  const photos = usePhotoDraft(now.photos, draft?.added)
  const forget = useDraft({
    kind: 'place', itemId: place?.id, draft, before, form, texts: { ...(tagText && { tag: tagText }) }, photos: photos.change,
  })
  const { run, working, failure } = useAction()
  const [steps, setSteps] = useState<Step[]>(() => [
    place || draft ? { screen: 'data' } : { screen: 'start', at: 0, search: { text: '' } },
  ])
  const [note, setNote] = useState<LocationNote>()
  const [automatic, setAutomatic] = useState<Automatic>({})
  const fields = useRef<HTMLElement>(null)
  const notesId = useId()
  const yearlyId = useId()
  const closeStep = () => { setSteps((open) => open.slice(0, -1)) }
  useBack(steps.length - 1, closeStep)

  const change = (changes: Partial<PlaceForm>) => { setForm((current) => ({ ...current, ...changes })) }

  const { locations } = form
  const similar = saved && !place ? findSimilar(saved.places, form.name, locations) : []

  const cancel = () => {
    void forget()
    onCancel()
  }

  /** Says whether the user agrees to lose what is written, besides the name. */
  const canLose = (parts: { locations: boolean }, question: string) => {
    const { ids } = photos.change
    // What the app suggests is not something that the user has written.
    const isSuggested = form.categoryId === automatic.categoryId
    const hasMore = hasMoreThanName({ ...form, ...(isSuggested && { categoryId: undefined }) }, parts) || tagText.trim() !== '' || ids.length > 0 || photos.preparing
    return !hasMore || window.confirm(question)
  }

  const openSaved = ({ id, name }: Place) => {
    if (!canLose({ locations: true }, `¿Abrir «${name}»? Se perderá lo que has escrito.`)) return
    void forget()
    saved?.onOpen(id)
  }

  const join = ({ id, name }: Place) => {
    if (!canLose({ locations: false }, `A «${name}» solo se añadirá la ubicación. El resto de lo que has escrito se perderá.`)) return
    void run(async () => {
      await addLocations(id, locations)
      await forget()
      onSaved(id)
    }, 'No se ha podido guardar. Inténtalo de nuevo.')
  }

  // Takes the user to the first wrong field.
  useEffect(() => {
    fields.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  }, [errors])

  const save = () => {
    const result = parseForm({ ...form, tags: addTag(form.tags, tagText, knownTags) })
    if ('errors' in result) {
      setErrors(result.errors)
      setExpanded(true)
      return
    }
    void run(async () => {
      if (place) await updatePlace(place.id, result.data, photos.change)
      const id = place ? place.id : await addPlace(result.data, photos.change)
      await forget()
      onSaved(id)
    }, 'No se ha podido guardar. Inténtalo de nuevo.')
  }

  const remove = (id: string, name: string) => {
    if (!window.confirm(`¿Borrar «${name}»? No se puede deshacer.`)) return
    void run(async () => {
      await deletePlace(id)
      await forget()
      onDeleted()
    }, 'No se ha podido borrar. Inténtalo de nuevo.')
  }

  /** Changes the name and the category of a new place, unless the user has written or chosen them. */
  const fill = (found: Omit<Automatic, 'asked'>, text: string, isLeaving = false) => {
    const typed = readLocationText(text)
    const typedName = typed.kind === 'name' ? typed.name : ''
    const name = found.name ?? (typedName || (automatic.asked ?? ''))
    const isOwnName = form.name.trim() !== '' && form.name !== automatic.name
    const isOwnCategory = form.categoryId !== undefined && form.categoryId !== automatic.categoryId
    setAutomatic({
      name: isOwnName ? undefined : name,
      categoryId: isOwnCategory ? undefined : found.categoryId,
      ...(isLeaving && { asked: name }),
    })
    return {
      ...(!isOwnName && { name }),
      ...(!isOwnCategory && { categoryId: found.categoryId }),
    }
  }

  const search = (at: number) => {
    // Another location of the same place is looked for with its name.
    setSteps([...steps, { screen: 'location', at, search: { text: at < locations.length ? '' : form.name.trim() } }])
  }

  const choose = ({ screen, at, search: { text } }: Exclude<Step, { screen: 'data' }>, chosen: ChosenLocation) => {
    const { location, note: known, found } = chosen
    // Without a result, changing the location says nothing new about what the place is.
    const isAbout = !place && at === 0 && (screen === 'start' || found !== undefined)
    change({
      locations: locations.toSpliced(at, 1, location),
      ...(isAbout && fill(found ? { name: found.name, categoryId: suggestCategory(found, categories) } : {}, text)),
    })
    setNote(known)
    if (screen === 'start') setSteps([...steps, { screen: 'data' }])
    else closeStep()
  }

  const step = steps[steps.length - 1]
  if (step.screen !== 'data') {
    const { at } = step
    const isStart = step.screen === 'start'
    const current = isStart ? undefined : locations.at(at)
    return (
      <LocationScreen
        key={steps.length}
        title={isStart ? 'Añadir sitio' : 'Ubicación'}
        backLabel={isStart ? 'Cancelar' : 'Atrás'}
        onBack={isStart ? cancel : closeStep}
        search={step.search}
        onSearchChange={(next) => { setSteps((open) => open.with(-1, { ...step, search: next })) }}
        name={form.name}
        position={position}
        others={locations.filter((_location, i) => i !== at)}
        onChoose={(chosen) => { choose(step, chosen) }}
        onLeave={(name) => {
          // The phone can close the app meanwhile: with a name there is something to continue.
          if (isStart && name) change(fill({}, name, true))
        }}
        start={isStart ? {
          noun: 'el sitio',
          saved: { places: saved?.places ?? [], categories, onOpen: openSaved },
          onSkip: (name) => {
            change({ locations: [], ...fill({}, name) })
            setSteps([...steps, { screen: 'data' }])
          },
        } : undefined}
      >
        {current && (
          <>
            <TextField
              label="Zona o dirección"
              placeholder="Opcional. Ejemplo: Sol"
              value={current.label ?? ''}
              onChange={(label) => { change({ locations: locations.with(at, { ...current, label }) }) }}
            />
            <button
              type="button"
              className="secondary delete"
              onClick={() => {
                change({ locations: locations.toSpliced(at, 1) })
                closeStep()
              }}
            >
              Quitar esta ubicación
            </button>
          </>
        )}
      </LocationScreen>
    )
  }

  const isStarted = steps.length > 1
  const canSave = form.name.trim() !== '' && !working && !photos.preparing
  const placeLocations = (
    <PlaceLocations
      locations={locations}
      note={note}
      position={position}
      titled={place !== undefined}
      adding={place !== undefined || locations.length > 1}
      onSearch={search}
      onTownChange={(at, reading) => {
        const location = { ...locations[at], ...reading.location }
        if (locations.some((other, i) => i !== at && isSamePoint(other, location))) return
        change({ locations: locations.with(at, location) })
        setNote({ point: location, title: nameReading(reading), reading })
      }}
    />
  )

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={isStarted ? closeStep : cancel}>{isStarted ? 'Atrás' : 'Cancelar'}</button>
        <h1>{place ? 'Editar sitio' : 'Añadir sitio'}</h1>
        {place ? <button type="button" disabled={!canSave} onClick={save}>Guardar</button> : <span />}
      </header>
      <main className="stack" ref={fields}>
        {failure && <p role="alert" className="error">{failure}</p>}
        {!place && placeLocations}
        <TextField
          label="Nombre"
          placeholder={place ? 'Lo único obligatorio' : '¿Cómo se llama?'}
          value={form.name}
          onChange={(name) => { change({ name }) }}
        />
        <SimilarPlaces
          similar={similar}
          categories={categories}
          locationCount={locations.length}
          onOpen={openSaved}
          onJoin={join}
          busy={working}
        />
        <CategoryChoice
          categories={categories}
          used={saved?.places.map(({ categoryId }) => categoryId) ?? []}
          value={form.categoryId}
          suggested={automatic.categoryId}
          onChange={(categoryId) => { change({ categoryId }) }}
        />
        {place && placeLocations}
        <VisitedChoice visited={form.visited} onChange={(visited) => { change({ visited }) }} />
        <button
          type="button"
          className="disclosure"
          aria-expanded={expanded}
          onClick={() => { setExpanded(!expanded) }}
        >
          {expanded ? 'Menos detalles' : 'Más detalles'}
          <Icon path={ICONS.expand} />
        </button>
        {expanded && (
          <>
            <PhotoField draft={photos} />
            {!place && locations.length === 1 && <AddLocation onPress={() => { search(1) }} />}
            {(form.categoryId === CUISINE_CATEGORY_ID || form.cuisine) && (
              <TextField
                label="Tipo de cocina"
                placeholder="Japonesa, italiana..."
                value={form.cuisine}
                onChange={(cuisine) => { change({ cuisine }) }}
              />
            )}
            {(form.categoryId === ROUTE_CATEGORY_ID || form.routeKm) && (
              <TextField
                label="Distancia de la ruta (km)"
                placeholder="9,5"
                inputMode="decimal"
                value={form.routeKm}
                error={errors.routeKm}
                onChange={(routeKm) => { change({ routeKm }) }}
              />
            )}
            {(form.categoryId === ROUTE_CATEGORY_ID || form.routeDifficulty) && (
              <Choices
                label="Dificultad"
                look="segments"
                options={DIFFICULTY_OPTIONS}
                value={form.routeDifficulty}
                onChange={(routeDifficulty) => { change({ routeDifficulty }) }}
              />
            )}
            <Choices
              label="Precio"
              look="chips"
              options={PRICE_OPTIONS}
              value={form.price}
              onChange={(price) => { change({ price }) }}
            />
            <Stars label="Valoración" value={form.rating} onChange={(rating) => { change({ rating }) }} />
            <Choices
              label="Ambiente"
              look="segments"
              options={SETTING_OPTIONS}
              value={form.setting}
              onChange={(setting) => { change({ setting }) }}
            />
            <Choices
              label="¿Hay que reservar?"
              look="segments"
              options={BOOKING_OPTIONS}
              value={form.needsBooking}
              onChange={(needsBooking) => { change({ needsBooking }) }}
            />
            <TagInput
              label="Etiquetas"
              noun="etiqueta"
              placeholder="Escribe una y pulsa Añadir"
              autoCapitalize="none"
              suggestionsLabel="Etiquetas que ya usas"
              tags={form.tags}
              onChange={(tags) => { change({ tags }) }}
              text={tagText}
              onTextChange={setTagText}
              known={knownTags}
            />
            <TextField
              label="Web"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              placeholder="https://"
              value={form.website}
              error={errors.website}
              onChange={(website) => { change({ website }) }}
            />
            <div className="dates">
              <TextField
                label="Desde"
                type="date"
                value={form.start}
                error={errors.dates}
                onChange={(start) => { change({ start }) }}
              />
              <TextField label="Hasta" type="date" value={form.end} onChange={(end) => { change({ end }) }} />
            </div>
            {(form.start || form.end) && (
              <label className="check" htmlFor={yearlyId}>
                Se repite cada año
                <input
                  id={yearlyId}
                  type="checkbox"
                  checked={form.yearly}
                  onChange={(event) => { change({ yearly: event.target.checked }) }}
                />
              </label>
            )}
            <div className="field">
              <label htmlFor={notesId}>Notas</label>
              <textarea
                id={notesId}
                rows={3}
                value={form.notes}
                onChange={(event) => { change({ notes: event.target.value }) }}
              />
            </div>
          </>
        )}
        {place && (
          <button
            type="button"
            className="secondary delete"
            disabled={working}
            onClick={() => { remove(place.id, place.name) }}
          >
            Borrar sitio
          </button>
        )}
      </main>
      {!place && (
        <div className="bottom-bar">
          <button type="button" className="primary" disabled={!canSave} onClick={save}>Guardar</button>
        </div>
      )}
    </>
  )
}
