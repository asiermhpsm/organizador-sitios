import { Icon, ICONS } from './Icon'

interface SearchBoxProps {
  /** Name of the box, which is also written inside while it is empty. */
  label: string
  value: string
  onChange: (value: string) => void
}

/** Box that filters what is on the screen while the user writes. */
export function SearchBox({ label, value, onChange }: SearchBoxProps) {
  return (
    <div className="search">
      <Icon path={ICONS.search} />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        autoComplete="off"
        enterKeyHint="search"
        value={value}
        onChange={(event) => { onChange(event.target.value) }}
        // Hides the keyboard, because the results are already on the screen.
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
      />
    </div>
  )
}
