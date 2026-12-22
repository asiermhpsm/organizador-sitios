import { useId } from 'react'
import { Icon, ICONS } from './Icon'
import type { Rating } from '../domain/place'

interface OptionGroupProps<T> {
  label: string
  options: { value: T; label: string }[]
  isChosen: (value: T) => boolean
  onPress: (value: T) => void
  /** Chips wrap in several lines; segments share one. */
  look: 'chips' | 'segments'
}

/** Title with a button for each option. */
function OptionGroup<T extends string | number | boolean>(props: OptionGroupProps<T>) {
  const { label, options, isChosen, onPress, look } = props
  const titleId = useId()

  return (
    <section className="field" role="group" aria-labelledby={titleId}>
      <h2 id={titleId}>{label}</h2>
      <div className={look}>
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={isChosen(option.value)}
            onClick={() => { onPress(option.value) }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </section>
  )
}

interface ChoicesProps<T> extends Pick<OptionGroupProps<T>, 'label' | 'options' | 'look'> {
  value: T | undefined
  onChange: (value: T | undefined) => void
}

/** Group of options where only one can be chosen. Pressing the chosen one clears it. */
export function Choices<T extends string | number | boolean>({ value, onChange, ...group }: ChoicesProps<T>) {
  return (
    <OptionGroup
      {...group}
      isChosen={(option) => option === value}
      onPress={(option) => { onChange(option === value ? undefined : option) }}
    />
  )
}

interface MultiChoicesProps<T> extends Pick<OptionGroupProps<T>, 'label' | 'options'> {
  values: T[]
  onChange: (values: T[]) => void
}

/** Group of options where several can be chosen. */
export function MultiChoices<T extends string | number>({ values, onChange, ...group }: MultiChoicesProps<T>) {
  return (
    <OptionGroup
      {...group}
      look="chips"
      isChosen={(option) => values.includes(option)}
      onPress={(option) => {
        onChange(values.includes(option) ? values.filter((value) => value !== option) : [...values, option])
      }}
    />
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
