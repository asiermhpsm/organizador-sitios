import { useId } from 'react'
import { addTag, suggestTags } from '../domain/tags'
import { Icon, ICONS } from './Icon'

interface TagInputProps {
  tags: string[]
  onChange: (tags: string[]) => void
  /** Text not added yet. The form keeps it so that saving does not lose it. */
  text: string
  onTextChange: (text: string) => void
  /** Tags used in other places, to suggest them. */
  known: string[]
}

/** Adds and removes tags one at a time. */
export function TagInput({ tags, onChange, text, onTextChange, known }: TagInputProps) {
  const id = useId()
  const suggestions = suggestTags(known, tags, text)

  const add = (tag: string) => {
    onChange(addTag(tags, tag, known))
    onTextChange('')
  }

  return (
    <div className="field">
      <label htmlFor={id}>Etiquetas</label>
      {tags.length > 0 && (
        <div className="chips">
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              className="chosen"
              aria-label={`Quitar etiqueta ${tag}`}
              onClick={() => { onChange(tags.filter((other) => other !== tag)) }}
            >
              {tag}
              <Icon path={ICONS.remove} />
            </button>
          ))}
        </div>
      )}
      <div className="tag-entry">
        <input
          id={id}
          value={text}
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="done"
          placeholder="Escribe una y pulsa Añadir"
          onChange={(event) => { onTextChange(event.target.value) }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) add(text)
          }}
        />
        <button type="button" className="secondary" disabled={!text.trim()} onClick={() => { add(text) }}>
          Añadir
        </button>
      </div>
      {suggestions.length > 0 && (
        <div className="chips" role="group" aria-label="Etiquetas que ya usas">
          {suggestions.map((tag) => (
            <button key={tag} type="button" onClick={() => { add(tag) }}>{tag}</button>
          ))}
        </div>
      )}
    </div>
  )
}
