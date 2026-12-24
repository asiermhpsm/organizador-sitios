import { PhotoImage } from './PhotoImage'

interface PhotosProps {
  ids: string[]
  /** Receives the position of the pressed one. */
  onOpen: (index: number) => void
}

/** Photos of a place or an idea in its details. Pressing one opens it in full screen. */
export function Photos({ ids, onOpen }: PhotosProps) {
  return (
    <div className="photos">
      {ids.map((id, i) => (
        <button
          key={id}
          type="button"
          aria-label={ids.length > 1 ? `Ver foto ${String(i + 1)} a pantalla completa` : 'Ver foto a pantalla completa'}
          onClick={() => { onOpen(i) }}
        >
          <PhotoImage id={id} alt="" />
        </button>
      ))}
    </div>
  )
}
