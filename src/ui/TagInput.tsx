import { useId } from 'react'
import { addTag, suggestTags } from '../domain/tags'
import { Icon, ICONS } from './Icon'

interface TagInputProps {
  label: string
  /** What each one is called, for example "etiqueta". */
  noun: string
  placeholder: string
  autoCapitalize: 'none' | 'words' | 'sentences'
  /** Tells the button apart when there are several in the screen. */
  addLabel?: string
  suggestionsLabel: string
  tags: string[]
  onChange: (tags: string[]) => void
  /** Text not added yet. The form keeps it so that saving does not lose it. */
  text: string
  onTextChange: (text: string) => void
  /** Tags used before, to suggest them. */
  known: string[]
}

/** Adds and removes tags, or other short texts, one at a time. */
export function TagInput(props: TagInputProps) {
  const { label, noun, placeholder, autoCapitalize, addLabel, suggestionsLabel } = props
  const { tags, onChange, text, onTextChange, known } = props
  const id = useId()
  const suggestions = suggestTags(known, tags, text)

  const add = (tag: string) => {
    onChange(addTag(tags, tag, known))
    onTextChange('')
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {tags.length > 0 && (
        <div className="chips">
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              className="chosen"
              aria-label={`Quitar ${noun} ${tag}`}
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
          autoCapitalize={autoCapitalize}
          enterKeyHint="done"
          placeholder={placeholder}
          onChange={(event) => { onTextChange(event.target.value) }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) add(text)
          }}
        />
        <button
          type="button"
          className="secondary"
          aria-label={addLabel}
          disabled={!text.trim()}
          onClick={() => { add(text) }}
        >
          Añadir
        </button>
      </div>
      {suggestions.length > 0 && (
        <div className="chips" role="group" aria-label={suggestionsLabel}>
          {suggestions.map((tag) => (
            <button key={tag} type="button" onClick={() => { add(tag) }}>{tag}</button>
          ))}
        </div>
      )}
    </div>
  )
}
