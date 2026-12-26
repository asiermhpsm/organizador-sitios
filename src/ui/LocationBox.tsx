import { useRef, type ClipboardEvent, type SyntheticEvent } from 'react'
import { readLocationText, type LocationText } from '../domain/locationText'
import { readCopiedText } from '../platform/clipboard'

interface LocationBoxProps {
  /** Name of the box, which is also written inside while it is empty. */
  label: string
  text: string
  /** What is told to the user under the box. */
  hint: string
  onHint: (hint: string) => void
  onWrite: (text: string) => void
  /** The user asks for what is written, or has pasted something that is surely a location. */
  onSearch: (content: LocationText) => void
  searching: boolean
  /** Whether the user has gone to Google Maps, and probably comes back with something copied. */
  isOutside?: boolean
  /** Whether it only admits names. */
  onlyNames?: boolean
  /** What to do with a pasted code that does not say its city. */
  townAdvice?: string
  autoFocus?: boolean
}

/** The only box where a location is looked for, by its name, its Plus Code or its coordinates. */
export function LocationBox(props: LocationBoxProps) {
  const { label, text, hint, onHint, onWrite, onSearch, searching, isOutside, onlyNames, townAdvice = '', autoFocus } = props
  const box = useRef<HTMLInputElement>(null)

  const submit = (event: SyntheticEvent) => {
    event.preventDefault()
    const name = text.trim()
    if (!name) return
    // Hides the keyboard, which would cover the results.
    box.current?.blur()
    onSearch(onlyNames ? { kind: 'name', name } : readLocationText(text))
  }

  /** Puts in the box what was copied. If it is surely a location, there is nothing else to press. */
  const take = (copied: string) => {
    onWrite(copied)
    const content = readLocationText(copied)
    if (content.kind === 'coordinates' || (content.kind === 'code' && content.certain)) onSearch(content)
    else if (content.kind === 'code') onHint(townAdvice)
  }

  const paste = async () => {
    const copied = await readCopiedText()
    if (copied) {
      take(copied)
      return
    }
    onHint(copied === ''
      ? 'No hay ningún texto copiado.'
      : 'No se ha podido leer lo que has copiado. Mantén pulsado el cuadro y elige Pegar.')
    box.current?.focus()
  }

  const onPaste = (event: ClipboardEvent) => {
    const copied = event.clipboardData.getData('text').trim()
    // Anything else is written where the user is, as in any box.
    if (onlyNames || ['name', 'wrong'].includes(readLocationText(copied).kind)) return
    event.preventDefault()
    take(copied)
  }

  return (
    <form className="field" onSubmit={submit}>
      <div className="tag-entry">
        <input
          ref={box}
          type="search"
          aria-label={label}
          placeholder={label}
          autoComplete="off"
          enterKeyHint="search"
          autoFocus={autoFocus}
          value={text}
          onChange={(event) => { onWrite(event.target.value) }}
          onPaste={onPaste}
        />
        {!onlyNames && (!text || isOutside)
          ? <button type="button" className="secondary paste" onClick={() => { void paste() }}>Pegar</button>
          : <button type="submit" className="secondary" disabled={!text.trim() || searching}>Buscar</button>}
      </div>
      <p className="hint" aria-live="polite">{hint}</p>
    </form>
  )
}
