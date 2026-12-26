import { useEffect, useId, useRef, useState } from 'react'
import { addLocations, addPlace, deletePlace, updatePlace } from '../data/places'
import { CUISINE_CATEGORY_ID, ROUTE_CATEGORY_ID, type Category } from '../domain/category'
import { formatCoordinates } from '../domain/coordinates'
import type { OpenDraft } from '../domain/draft'
import { findSimilar } from '../domain/duplicates'
import type { FoundPlace } from '../domain/geocoding'
import { parseLocations } from '../domain/locationForm'
import type { Coordinates, Place } from '../domain/place'
import { EMPTY_FORM, hasMoreThanName, parseForm, toForm, type PlaceForm, type PlaceFormErrors } from '../domain/placeForm'
import { addTag } from '../domain/tags'
import { useBack } from '../platform/backGesture'
import { Choices, Stars, VisitedChoice } from './Choices'
import { Icon, ICONS } from './Icon'
import { LocationsField } from './LocationsField'
import { DIFFICULTY_OPTIONS, PRICE_OPTIONS, SETTING_OPTIONS } from './options'
import { PhotoField } from './PhotoField'
import { PlaceSearchScreen } from './PlaceSearchScreen'
import { SimilarPlaces } from './SimilarPlaces'
import { TagInput } from './TagInput'
import { TextField } from './TextField'
import { useAction } from './useAction'
import { useDraft, useStart } from './useDraft'
import { usePhotoDraft } from './usePhotoDraft'

const BOOKING_OPTIONS = [{ value: true, label: 'Sí' }, { value: false, label: 'No' }]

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

/** Screen to add or edit a place. */
export function PlaceFormScreen(props: PlaceFormScreenProps) {
  const { place, draft, categories, knownTags, saved, position, onCancel, onSaved, onDeleted } = props
  const { before, now } = useStart(() => (place ? toForm(place) : EMPTY_FORM), place?.photos, draft)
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
  const [locating, setLocating] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [searching, setSearching] = useState(false)
  const fields = useRef<HTMLElement>(null)
  const notesId = useId()
  const yearlyId = useId()
  useBack(searching ? 1 : 0, () => { setSearching(false) })

  const change = (changes: Partial<PlaceForm>) => { setForm((current) => ({ ...current, ...changes })) }

  const written = parseLocations(form)
  const locations = 'error' in written ? [] : written.locations
  const similar = saved && !place ? findSimilar(saved.places, form.name, locations) : []

  /** Says whether the user agrees to lose what is written, besides the name. */
  const canLose = (parts: { locations: boolean }, question: string) => {
    const { ids } = photos.change
    const hasMore = hasMoreThanName(form, parts) || tagText.trim() !== '' || ids.length > 0 || photos.preparing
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

  const choose = ({ name, address, location }: FoundPlace) => {
    // The name that the user wrote is never replaced.
    change({ coordinates: formatCoordinates(location), label: address, name: form.name.trim() ? form.name : name })
    setErrors({ ...errors, coordinates: undefined })
    setLocationMessage(`Elegido: ${[name, address].filter(Boolean).join(', ')}`)
    setSearching(false)
  }

  if (searching) {
    return (
      <PlaceSearchScreen
        initialText={form.name.trim()}
        saving="el sitio"
        position={position}
        onChoose={choose}
        onCancel={() => { setSearching(false) }}
      />
    )
  }

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={() => { void forget(); onCancel() }}>Cancelar</button>
        <h1>{place ? 'Editar sitio' : 'Nuevo sitio'}</h1>
        <button
          type="button"
          disabled={!form.name.trim() || working || locating || photos.preparing}
          onClick={save}
        >
          Guardar
        </button>
      </header>
      <main className="stack" ref={fields}>
        {failure && <p role="alert" className="error">{failure}</p>}
        <TextField
          label="Nombre"
          placeholder="Lo único obligatorio"
          value={form.name}
          onChange={(name) => { change({ name }) }}
        />
        <SimilarPlaces
          similar={similar}
          categories={categories}
          locationCount={locations.length}
          onOpen={openSaved}
          onJoin={join}
          busy={working || locating}
        />
        <Choices
          label="Categoría"
          look="chips"
          options={categories.map(({ id, name }) => ({ value: id, label: name }))}
          value={form.categoryId}
          onChange={(categoryId) => { change({ categoryId }) }}
        />
        <LocationsField
          form={form}
          name={form.name}
          position={position}
          error={errors.coordinates}
          onErrorChange={(coordinates) => { setErrors({ ...errors, coordinates }) }}
          onChange={change}
          locating={locating}
          onLocatingChange={setLocating}
          message={locationMessage}
          onMessageChange={setLocationMessage}
          onSearch={() => { setSearching(true) }}
        />
        <PhotoField draft={photos} />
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
            <section className="field">
              <h2>Estado</h2>
              <VisitedChoice visited={form.visited} onChange={(visited) => { change({ visited }) }} />
            </section>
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
    </>
  )
}
