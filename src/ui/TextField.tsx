import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  /** Content between the label and the box. */
  children?: ReactNode
}

/** Text box with its label and, if it is wrong, the reason. */
export function TextField({ label, value, onChange, error, children, ...input }: TextFieldProps) {
  const id = useId()

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      <input
        autoComplete="off"
        {...input}
        id={id}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => { onChange(event.target.value) }}
      />
      {error && <p id={`${id}-error`} className="error">{error}</p>}
    </div>
  )
}
