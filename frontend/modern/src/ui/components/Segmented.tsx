/** Segmented control for page-level and sheet-level tabs. */
import type { ReactNode } from 'react'

export interface SegmentedOption<T extends string> {
  key: T
  label: ReactNode
  count?: number
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  fullWidth = false,
  className = '',
}: {
  options: Array<SegmentedOption<T>>
  value: T
  onChange: (key: T) => void
  label: string
  fullWidth?: boolean
  className?: string
}) {
  return (
    <div className={`segmented ${fullWidth ? 'segmented-full' : ''} ${className}`.trim()} role="tablist" aria-label={label}>
      {options.map(option => (
        <button
          key={option.key}
          type="button"
          role="tab"
          aria-selected={value === option.key}
          className={value === option.key ? 'active' : ''}
          onClick={() => onChange(option.key)}
        >
          <span>{option.label}</span>
          {option.count !== undefined && <span className="segmented-count">{option.count}</span>}
        </button>
      ))}
    </div>
  )
}
