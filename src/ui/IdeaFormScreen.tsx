import { useEffect, useId, useRef, useState } from 'react'
import { addIdea, deleteIdea, updateIdea } from '../data/ideas'
import { formatCoordinates } from '../domain/coordinates'
import type { OpenDraft } from '../domain/draft'
import type { FoundPlace } from '../domain/geocoding'
import type { Idea } from '../domain/idea'
import { EMPTY_IDEA_FORM, parseIdeaForm, toIdeaForm, type IdeaForm, type IdeaFormErrors } from '../domain/ideaForm'
import type { Coordinates } from '../domain/place'
import { addTag } from '../domain/tags'
import { useBack } from '../platform/backGesture'
import { BoughtChoice } from './Choices'
import { Icon, ICONS } from './Icon'
import { LocationField } from './LocationField'
import { PhotoField } from './PhotoField'
import { PlaceSearchScreen } from './PlaceSearchScreen'
import { TagInput } from './TagInput'
import { TextField } from './TextField'
import { useAction } from './useAction'
import { useDraft, useStart } from './useDraft'
import { usePhotoDraft } from './usePhotoDraft'

interface IdeaFormScreenProps {
  /** Idea to edit; without it, a new one is added. */
  idea?: Idea
  /** What was left written in this form, to continue it. */
  draft?: OpenDraft
  /** People and occasions of other ideas, to suggest them. */
  knownRecipients: string[]
  knownOccasions: string[]
  /** Where the user is, if known. */
  position?: Coordinates
  onCancel: () => void
  onSaved: (id: string) => void
  onDeleted: () => void
}

/** Screen to add or edit an idea. */
export function IdeaFormScreen(props: IdeaFormScreenProps) {
  const { idea, draft, knownRecipients, knownOccasions, position, onCancel, onSaved, onDeleted } = props
  const { before, now } = useStart(() => (idea ? toIdeaForm(idea) : EMPTY_IDEA_FORM), idea?.photos, draft)
  const [form, setForm] = useState<IdeaForm>(now.form)
  const [recipientText, setRecipientText] = useState(now.texts.recipient ?? '')
  const [occasionText, setOccasionText] = useState(now.texts.occasion ?? '')
  // With everything that was left written at sight.
  const [expanded, setExpanded] = useState(idea !== undefined || draft !== undefined)
  const [errors, setErrors] = useState<IdeaFormErrors>({})
  const photos = usePhotoDraft(now.photos, draft?.added)
  const forget = useDraft({
    kind: 'idea',
    itemId: idea?.id,
    draft,
    before,
    form,
    texts: { ...(recipientText && { recipient: recipientText }), ...(occasionText && { occasion: occasionText }) },
    photos: photos.change,
  })
  const { run, working, failure } = useAction()
  const [locating, setLocating] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [searching, setSearching] = useState(false)
  const fields = useRef<HTMLElement>(null)
  const notesId = useId()
  useBack(searching ? 1 : 0, () => { setSearching(false) })

  const change = (changes: Partial<IdeaForm>) => { setForm((current) => ({ ...current, ...changes })) }

  // Takes the user to the first wrong field.
  useEffect(() => {
    fields.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  }, [errors])

  const save = () => {
    const result = parseIdeaForm({
      ...form,
      recipients: addTag(form.recipients, recipientText, knownRecipients),
      occasions: addTag(form.occasions, occasionText, knownOccasions),
    })
    if ('errors' in result) {
      setErrors(result.errors)
      setExpanded(true)
      return
    }
    void run(async () => {
      if (idea) await updateIdea(idea.id, result.data, photos.change)
      const id = idea ? idea.id : await addIdea(result.data, photos.change)
      await forget()
      onSaved(id)
    }, 'No se ha podido guardar. Inténtalo de nuevo.')
  }

  const remove = ({ id, name }: Idea) => {
    if (!window.confirm(`¿Borrar «${name}»? No se puede deshacer.`)) return
    void run(async () => {
      await deleteIdea(id)
      await forget()
      onDeleted()
    }, 'No se ha podido borrar. Inténtalo de nuevo.')
  }

  const choose = ({ name, address, location }: FoundPlace) => {
    // The shop that the user wrote is never replaced.
    change({ coordinates: formatCoordinates(location), shop: form.shop.trim() ? form.shop : name })
    setErrors({ ...errors, coordinates: undefined })
    setLocationMessage(`Elegido: ${[name, address].filter(Boolean).join(', ')}`)
    setSearching(false)
  }

  if (searching) {
    return (
      <PlaceSearchScreen
        initialText={form.shop.trim()}
        saving="la idea"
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
        <h1>{idea ? 'Editar idea' : 'Nueva idea'}</h1>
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
        <TagInput
          label="Para quién"
          noun="persona"
          placeholder="Escribe un nombre"
          autoCapitalize="words"
          addLabel="Añadir persona"
          suggestionsLabel="Personas que ya usas"
          tags={form.recipients}
          onChange={(recipients) => { change({ recipients }) }}
          text={recipientText}
          onTextChange={setRecipientText}
          known={knownRecipients}
        />
        <TextField
          label="Precio aproximado (€)"
          placeholder="25"
          inputMode="decimal"
          value={form.price}
          error={errors.price}
          onChange={(price) => { change({ price }) }}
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
            <TagInput
              label="Ocasión"
              noun="ocasión"
              placeholder="Cumpleaños, Navidad..."
              autoCapitalize="sentences"
              addLabel="Añadir ocasión"
              suggestionsLabel="Ocasiones que ya usas"
              tags={form.occasions}
              onChange={(occasions) => { change({ occasions }) }}
              text={occasionText}
              onTextChange={setOccasionText}
              known={knownOccasions}
            />
            <TextField
              label="Tienda"
              placeholder="Si se vende en una tienda física"
              value={form.shop}
              onChange={(shop) => { change({ shop }) }}
            />
            <LocationField
              name={form.shop}
              position={position}
              value={form.coordinates}
              error={errors.coordinates}
              onChange={(coordinates) => { change({ coordinates }) }}
              locating={locating}
              onLocatingChange={setLocating}
              message={locationMessage}
              onMessageChange={setLocationMessage}
              onCodeRead={() => { if (errors.coordinates) setErrors({ ...errors, coordinates: undefined }) }}
              onSearch={() => { setSearching(true) }}
            />
            <section className="field">
              <h2>Estado</h2>
              <BoughtChoice bought={form.bought} onChange={(bought) => { change({ bought }) }} />
            </section>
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
        {idea && (
          <button type="button" className="secondary delete" disabled={working} onClick={() => { remove(idea) }}>
            Borrar idea
          </button>
        )}
      </main>
    </>
  )
}
