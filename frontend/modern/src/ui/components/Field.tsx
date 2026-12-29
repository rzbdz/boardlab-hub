/** Field (label + input/control + hint) and SearchField. */
import type { InputHTMLAttributes, ReactNode } from 'react'
import { IconSearch } from './icons.tsx'

export function Field({ label, hint, htmlFor, children }: {
  label?: string
  hint?: string
  htmlFor?: string
  children: ReactNode
}) {
  return (
    <div className="field-group">
      {label && <label className="field-label" htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  )
}

export function SearchField({
  value,
  onChange,
  placeholder = '搜索…',
  label = '搜索',
  className = '',
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string
  onChange: (value: string) => void
  label?: string
}) {
  return (
    <div className={`search-wrap ${className}`.trim()}>
      <IconSearch size={15} />
      <input
        type="search"
        className="input"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        {...rest}
      />
    </div>
  )
}
