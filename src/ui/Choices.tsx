import { useId, type ReactNode } from 'react'
import { Icon, ICONS } from './Icon'
import type { Rating } from '../domain/place'

interface OptionGroupProps<T> {
  label: string
  options: { value: T; label: string }[]
  isChosen: (value: T) => boolean
  onPress: (value: T) => void
  /** Chips wrap in several lines; segments share one. */
  look: 'chips' | 'segments'
  /** What goes after the options. */
  more?: ReactNode
  hint?: ReactNode
}

/** Title with a button for each option. */
function OptionGroup<T extends string | number | boolean>(props: OptionGroupProps<T>) {
  const { label, options, isChosen, onPress, look, more, hint } = props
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
        {more}
      </div>
      {hint && <p className="hint">{hint}</p>}
    </section>
  )
}

interface ChoicesProps<T> extends Pick<OptionGroupProps<T>, 'label' | 'options' | 'look' | 'more' | 'hint'> {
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

interface AnyOrOneProps<T> {
  label: string
  options: { value: T; label: string }[]
  value: T | undefined
  onChange: (value: T | undefined) => void
  /** Name of the option that chooses all of them. */
  anyLabel?: string
}

/** One option or all of them. */
export function AnyOrOne<T extends string | boolean>(props: AnyOrOneProps<T>) {
  const { label, options, value, onChange, anyLabel = 'Todos' } = props
  return (
    <Choices<T | 'any'>
      label={label}
      look="segments"
      options={[{ value: 'any', label: anyLabel }, ...options]}
      value={value ?? 'any'}
      onChange={(chosen) => { onChange(chosen === 'any' ? undefined : chosen) }}
    />
  )
}

interface StateChoiceProps {
  /** Names of the state before and after. */
  labels: [string, string]
  done: boolean
  onChange: (done: boolean) => void
}

/** Two states, one of which is always chosen. */
function StateChoice({ labels, done, onChange }: StateChoiceProps) {
  return (
    <div className="segments" role="group" aria-label="Estado">
      {labels.map((label, i) => (
        <button
          key={label}
          type="button"
          aria-pressed={done === (i === 1)}
          onClick={() => { onChange(i === 1) }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

interface VisitedChoiceProps {
  visited: boolean
  onChange: (visited: boolean) => void
}

/** Whether a place is pending or visited. */
export function VisitedChoice({ visited, onChange }: VisitedChoiceProps) {
  return <StateChoice labels={['Pendiente', 'Visitado']} done={visited} onChange={onChange} />
}

interface BoughtChoiceProps {
  bought: boolean
  onChange: (bought: boolean) => void
}

/** Whether an idea is still to buy or bought. */
export function BoughtChoice({ bought, onChange }: BoughtChoiceProps) {
  return <StateChoice labels={['Por comprar', 'Comprada']} done={bought} onChange={onChange} />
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
