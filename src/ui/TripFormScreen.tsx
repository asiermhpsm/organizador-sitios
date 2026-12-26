import { useEffect, useId, useRef, useState } from 'react'
import { addTrip, deleteTrip, updateTrip } from '../data/trips'
import type { Destination } from '../domain/cities'
import { countryName } from '../domain/countries'
import { toDay } from '../domain/dates'
import type { OpenDraft } from '../domain/draft'
import type { FoundPlace } from '../domain/geocoding'
import { MAX_TRIP_PHOTOS } from '../domain/photo'
import type { Coordinates } from '../domain/place'
import { tripTitle, type Trip } from '../domain/trip'
import {
  addCity, addCountry, EMPTY_TRIP_FORM, parseTripForm, toTripForm, type DateKind, type TripForm, type TripFormErrors,
} from '../domain/tripForm'
import { useBack } from '../platform/backGesture'
import { Choices, Stars } from './Choices'
import { DestinationScreen } from './DestinationScreen'
import { Icon, ICONS } from './Icon'
import { PhotoField } from './PhotoField'
import { PlaceSearchScreen } from './PlaceSearchScreen'
import { TextField } from './TextField'
import { useAction } from './useAction'
import { useCities } from './useCities'
import { useDraft, useStart } from './useDraft'
import { usePhotoDraft } from './usePhotoDraft'

const DATE_KINDS: { value: DateKind; label: string }[] = [
  { value: 'days', label: 'Días' },
  { value: 'month', label: 'Mes' },
  { value: 'year', label: 'Año' },
  { value: 'unknown', label: 'No lo sé' },
]

interface TripFormScreenProps {
  /** Trip to edit; without it, a new one is added. */
  trip?: Trip
  /** What was left written in this form, to continue it. */
  draft?: OpenDraft
  /** Where the user is, if known. */
  position?: Coordinates
  onCancel: () => void
  onSaved: () => void
  onDeleted: () => void
}

/** Screen to add or edit a trip already made. */
export function TripFormScreen({ trip, draft, position, onCancel, onSaved, onDeleted }: TripFormScreenProps) {
  const { before, now } = useStart(() => (trip ? toTripForm(trip) : EMPTY_TRIP_FORM), trip?.photos, draft)
  const [form, setForm] = useState<TripForm>(now.form)
  const [errors, setErrors] = useState<TripFormErrors>({})
  const [expanded, setExpanded] = useState(Boolean(draft ?? (trip && (trip.photos ?? trip.rating ?? trip.notes))))
  const photos = usePhotoDraft(now.photos, draft?.added, MAX_TRIP_PHOTOS)
  const forget = useDraft({ kind: 'trip', itemId: trip?.id, draft, before, form, photos: photos.change })
  // Read as soon as the form opens, so that it is ready when the user searches.
  const cities = useCities()
  // What is open over the form. The search on the Internet starts with the text that was not found.
  const [search, setSearch] = useState<{ place?: string }>()
  const [message, setMessage] = useState('')
  const { run, working, failure } = useAction()
  const notesId = useId()
  const fields = useRef<HTMLElement>(null)
  const today = toDay(new Date())
  useBack(!search ? 0 : search.place === undefined ? 1 : 2, () => { setSearch(search?.place === undefined ? undefined : {}) })
  const isEmpty = form.cities.length + form.countries.length === 0
  const cannotSave = isEmpty || working || photos.preparing

  // Takes the user to the first wrong field.
  useEffect(() => {
    fields.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  }, [errors])

  const change = (changes: Partial<TripForm>) => { setForm((current) => ({ ...current, ...changes })) }

  const save = (another: boolean) => {
    setMessage('')
    const result = parseTripForm(form, today)
    if ('errors' in result) {
      setErrors(result.errors)
      return
    }
    void run(async () => {
      if (trip) await updateTrip(trip.id, result.data, photos.change)
      else await addTrip(result.data, photos.change)
      if (!another) {
        await forget()
        onSaved()
        return
      }
      const next = { ...EMPTY_TRIP_FORM, dateKind: form.dateKind }
      await forget({ form: next, texts: {}, photos: [] })
      setForm(next)
      photos.clear()
      setErrors({})
      setExpanded(false)
      setMessage(`Guardado: ${tripTitle(result.data)}.`)
      if (fields.current) fields.current.scrollTop = 0
    }, 'No se ha podido guardar. Inténtalo de nuevo.')
  }

  const remove = (saved: Trip) => {
    if (!window.confirm(`¿Borrar «${tripTitle(saved)}»? No se puede deshacer.`)) return
    void run(async () => {
      await deleteTrip(saved.id)
      await forget()
      onDeleted()
    }, 'No se ha podido borrar. Inténtalo de nuevo.')
  }

  const add = (destination: Destination) => {
    setForm((current) => ('city' in destination
      ? addCity(current, destination.city)
      : addCountry(current, destination.country.code)))
  }

  const addFound = ({ name, location, country = '', isTown }: FoundPlace) => {
    add({ city: { name, ...(!isTown && { kind: 'place' }), location, country } })
    setSearch({})
  }

  const chosen = !isEmpty && (
    <div className="chips">
      {form.cities.map((city, i) => {
        const label = `${city.name}, ${countryName(city.country)}`
        return (
          <button
            key={i}
            type="button"
            aria-label={`Quitar ${label}`}
            onClick={() => { change({ cities: form.cities.filter((other) => other !== city) }) }}
          >
            {label}
            <Icon path={ICONS.remove} />
          </button>
        )
      })}
      {form.countries.map((code) => (
        <button
          key={code}
          type="button"
          aria-label={`Quitar ${countryName(code)}`}
          onClick={() => { change({ countries: form.countries.filter((other) => other !== code) }) }}
        >
          {countryName(code)}
          <Icon path={ICONS.remove} />
        </button>
      ))}
    </div>
  )

  if (search?.place !== undefined) {
    return (
      <PlaceSearchScreen
        initialText={search.place}
        saving="el viaje"
        near={form.cities.at(-1)?.location ?? position}
        onChoose={addFound}
        onCancel={() => { setSearch({}) }}
      />
    )
  }
  if (search) {
    return (
      <DestinationScreen
        cities={cities}
        chosen={chosen}
        onAdd={add}
        onSearchTown={(place) => { setSearch({ place }) }}
        onDone={() => { setSearch(undefined) }}
      />
    )
  }

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={() => { void forget(); onCancel() }}>{message ? 'Cerrar' : 'Cancelar'}</button>
        <h1>{trip ? 'Editar viaje' : 'Nuevo viaje'}</h1>
        <button type="button" disabled={cannotSave} onClick={() => { save(false) }}>Guardar</button>
      </header>
      <main className="stack" ref={fields}>
        {failure && <p role="alert" className="error">{failure}</p>}
        <p role="status" className="hint">{message}</p>
        <TextField
          label="Nombre del viaje"
          placeholder="Opcional. Ejemplo: Luna de miel"
          value={form.name}
          onChange={(name) => { change({ name }) }}
        />
        <section className="field">
          <h2>Dónde</h2>
          {chosen}
          <button type="button" className="secondary locate" onClick={() => { setSearch({}) }}>
            <Icon path={ICONS.search} />
            Añadir ciudad, país o lugar
          </button>
        </section>
        <Choices
          label="Cuándo"
          look="segments"
          options={DATE_KINDS}
          value={form.dateKind}
          onChange={(dateKind) => {
            // One of them is always chosen.
            if (dateKind) change({ dateKind })
            setErrors({})
          }}
        />
        {form.dateKind === 'days' && (
          <div className="dates">
            <TextField
              label="Ida"
              type="date"
              max={today}
              value={form.start}
              error={errors.start}
              // The return is not going to be before, so it does not have to be looked for from today.
              onChange={(start) => { change({ start, end: form.end || start }) }}
            />
            <TextField
              label="Vuelta"
              type="date"
              max={today}
              value={form.end}
              error={errors.end}
              onChange={(end) => { change({ end }) }}
            />
          </div>
        )}
        {form.dateKind === 'month' && (
          <TextField
            label="Mes del viaje"
            type="month"
            max={today.slice(0, 7)}
            value={form.month}
            error={errors.month}
            onChange={(month) => { change({ month }) }}
          />
        )}
        {form.dateKind === 'year' && (
          <TextField
            label="Año del viaje"
            inputMode="numeric"
            maxLength={4}
            value={form.year}
            error={errors.year}
            onChange={(year) => { change({ year }) }}
          />
        )}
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
            <PhotoField title="Foto de portada" draft={photos} />
            <Stars label="Valoración" value={form.rating} onChange={(rating) => { change({ rating }) }} />
            <div className="field">
              <label htmlFor={notesId}>Notas</label>
              <textarea
                id={notesId}
                rows={4}
                value={form.notes}
                onChange={(event) => { change({ notes: event.target.value }) }}
              />
            </div>
          </>
        )}
        {trip ? (
          <button type="button" className="secondary delete" disabled={working} onClick={() => { remove(trip) }}>
            Borrar viaje
          </button>
        ) : (
          <button type="button" className="primary" disabled={cannotSave} onClick={() => { save(true) }}>
            Guardar y añadir otro
          </button>
        )}
      </main>
    </>
  )
}
