import { useEffect, useId, useRef, useState } from 'react'
import { addIdea, deleteIdea, updateIdea } from '../data/ideas'
import { roundCoordinates } from '../domain/coordinates'
import type { OpenDraft } from '../domain/draft'
import type { Idea } from '../domain/idea'
import {
  EMPTY_IDEA_FORM, parseIdeaForm, toIdeaForm, upgradeIdeaForm, type IdeaForm, type IdeaFormErrors,
} from '../domain/ideaForm'
import { readLocationText } from '../domain/locationText'
import type { Coordinates } from '../domain/place'
import { nameReading } from '../domain/plusCodeReading'
import { addTag } from '../domain/tags'
import { useBack } from '../platform/backGesture'
import { BoughtChoice } from './Choices'
import { Icon, ICONS } from './Icon'
import { LocationScreen, type ChosenLocation, type LocationSearch } from './LocationScreen'
import { PhotoField } from './PhotoField'
import { ShopField, type ShopNote } from './ShopField'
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
  const { before, now } = useStart(() => (idea ? toIdeaForm(idea) : EMPTY_IDEA_FORM), idea?.photos, draft && {
    ...draft, before: upgradeIdeaForm(draft.before), written: upgradeIdeaForm(draft.written),
  })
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
  // The search of the shop, while it is open, and whether there was none yet.
  const [search, setSearch] = useState<LocationSearch & { isNew: boolean }>()
  const [note, setNote] = useState<ShopNote>()
  const [naming, setNaming] = useState(!form.shop.trim() && form.location !== undefined)
  // A shop with a location is changed for another one. A name alone is what the user calls it, and is kept.
  const [isOwnShop, setIsOwnShop] = useState(form.shop.trim() !== '' && !form.location)
  // The name with which the user went to Google Maps, for when they come back with a code.
  const [asked, setAsked] = useState('')
  const fields = useRef<HTMLElement>(null)
  const notesId = useId()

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

  const writeShop = (shop: string) => {
    change({ shop })
    setIsOwnShop(shop.trim() !== '')
  }

  const closeSearch = () => {
    setSearch(undefined)
    setNaming(!form.shop.trim() && form.location !== undefined)
  }
  useBack(search ? 1 : 0, closeSearch)

  /** Puts a name that comes from the search. */
  const nameShop = (shop: string) => {
    setIsOwnShop(false)
    setNaming(!shop)
    setSearch(undefined)
    return { shop }
  }

  const choose = ({ location, note: { title, detail, reading }, found }: ChosenLocation, text: string) => {
    const written = readLocationText(text)
    const searched = (written.kind === 'name' && written.name) || asked
    const point = { location: roundCoordinates(location) }
    const isKept = form.shop.trim() !== '' && (isOwnShop || !found)
    if (isKept) setSearch(undefined)
    change({ ...point, ...(!isKept && nameShop(found?.name ?? searched)) })
    // A result without address is only worth saying if the shop is not called like it.
    const place = found && (found.address || (isKept ? found.name : undefined))
    setNote({ title: found ? place : title, detail, reading })
  }

  if (search) {
    const { isNew } = search
    return (
      <LocationScreen
        title="Tienda"
        backLabel="Atrás"
        onBack={closeSearch}
        search={search}
        onSearchChange={(next) => { setSearch({ ...next, isNew }) }}
        name={form.shop}
        position={position}
        onChoose={(chosen) => { choose(chosen, search.text) }}
        onLeave={setAsked}
        start={isNew ? { noun: 'la tienda', onSkip: (name) => { change(nameShop(name)) } } : undefined}
      >
        {!isNew && (
          <>
            <TextField label="Nombre de la tienda" placeholder="Opcional" value={form.shop} onChange={writeShop} />
            <button
              type="button"
              className="secondary delete"
              onClick={() => {
                change({ shop: '', location: undefined })
                setNote(undefined)
                setNaming(false)
                setIsOwnShop(false)
                setSearch(undefined)
              }}
            >
              Quitar la tienda
            </button>
          </>
        )}
      </LocationScreen>
    )
  }

  return (
    <>
      <header className="top-bar form-bar">
        <button type="button" onClick={() => { void forget(); onCancel() }}>Cancelar</button>
        <h1>{idea ? 'Editar idea' : 'Nueva idea'}</h1>
        <button
          type="button"
          disabled={!form.name.trim() || working || photos.preparing}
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
        <ShopField
          shop={form.shop}
          location={form.location}
          note={note}
          position={position}
          naming={naming}
          onNameChange={writeShop}
          onSearch={() => {
            setAsked('')
            setSearch({
              text: form.location ? '' : form.shop.trim(),
              isNew: !form.shop.trim() && !form.location,
            })
          }}
          onTownChange={(reading) => {
            change({ location: roundCoordinates(reading.location) })
            setNote({ title: nameReading(reading), reading })
          }}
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
