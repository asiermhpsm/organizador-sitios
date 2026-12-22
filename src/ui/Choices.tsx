import { useId } from 'react'
import { Icon, ICONS } from './Icon'
import type { Rating } from '../domain/place'

interface ChoicesProps<T> {
  label: string
  options: { value: T; label: string }[]
  value: T | undefined
  onChange: (value: T | undefined) => void
  /** Chips wrap in several lines; segments share one. */
  look: 'chips' | 'segments'
}

/** Group of options where only one can be chosen. Pressing the chosen one clears it. */
export function Choices<T extends string | number | boolean>(props: ChoicesProps<T>) {
  const { label, options, value, onChange, look } = props
  const titleId = useId()

  return (
    <section className="field" role="group" aria-labelledby={titleId}>
      <h2 id={titleId}>{label}</h2>
      <div className={look}>
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => { onChange(option.value === value ? undefined : option.value) }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </section>
  )
}

const VISITED_OPTIONS = [
  { visited: false, label: 'Pendiente' },
  { visited: true, label: 'Visitado' },
]

interface VisitedChoiceProps {
  visited: boolean
  onChange: (visited: boolean) => void
}

/** Pending or visited. One of them is always chosen. */
export function VisitedChoice({ visited, onChange }: VisitedChoiceProps) {
  return (
    <div className="segments" role="group" aria-label="Estado">
      {VISITED_OPTIONS.map((option) => (
        <button
          key={option.label}
          type="button"
          aria-pressed={option.visited === visited}
          onClick={() => { onChange(option.visited) }}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

const RATINGS: Rating[] = [1, 2, 3, 4, 5]

interface StarsProps {
  label: string
  value: Rating | undefined
  onChange: (value: Rating | undefined) => void
}

/** Rating from 1 to 5. Pressing the current one removes it. */
export function Stars({ label, value, onChange }: StarsProps) {
  const titleId = useId()

  return (
    <section className="field" role="group" aria-labelledby={titleId}>
      <h2 id={titleId}>{label}</h2>
      <div className="stars">
        {RATINGS.map((rating) => (
          <button
            key={rating}
            type="button"
            aria-label={`${String(rating)} de 5`}
            aria-pressed={rating === value}
            onClick={() => { onChange(rating === value ? undefined : rating) }}
          >
            <Icon path={ICONS.star} filled={rating <= (value ?? 0)} />
          </button>
        ))}
      </div>
    </section>
  )
}
