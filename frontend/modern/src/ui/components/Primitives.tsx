/** Shared visual primitives: SlotGlyph, StatusDot, Avatar, Switch, Disclosure, KvList, EmptyState. */
import { useState, type ReactNode } from 'react'
import { IconChevronRight } from './icons.tsx'

export type SlotTone = 'free' | 'mine' | 'other' | 'problem' | 'empty'

export function SlotGlyph({ label, tone }: { label: string | number, tone: SlotTone }) {
  return <div className={`slot-glyph ${tone}`}>{label}</div>
}

export type DotTone = 'free' | 'mine' | 'other' | 'problem' | 'online' | 'offline'

export function StatusDot({ tone, label, title, className = '' }: {
  tone: DotTone
  label?: ReactNode
  title?: string
  className?: string
}) {
  if (label === undefined) {
    return <span className={`status-dot ${tone} ${className}`.trim()} title={title} />
  }
  return (
    <span className={`status-indicator ${tone === 'problem' ? 'problem' : ''} ${className}`.trim()} title={title}>
      <span className={`status-dot ${tone}`} />
      <span>{label}</span>
    </span>
  )
}

export function Avatar({ name, size = 'sm', agent = false }: { name: string, size?: 'sm' | 'md', agent?: boolean }) {
  const letter = (name.trim()[0] ?? '?').toUpperCase()
  return (
    <span className={`avatar ${size === 'md' ? 'avatar-md' : ''} ${agent ? 'avatar-agent' : ''}`.trim()}>
      {letter}
    </span>
  )
}

export function Switch({ checked, onChange, label, disabled = false }: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={event => {
        event.stopPropagation()
        onChange(!checked)
      }}
    />
  )
}

export function Disclosure({ summary, count, defaultOpen = false, onToggle, children }: {
  summary: string
  count?: number
  defaultOpen?: boolean
  onToggle?: (open: boolean) => void
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <details
      className="disclosure"
      open={open}
      onToggle={event => {
        const next = (event.currentTarget as HTMLDetailsElement).open
        setOpen(next)
        onToggle?.(next)
      }}
    >
      <summary>
        <IconChevronRight size={14} className="disclosure-chevron" />
        <span>{summary}</span>
        {count !== undefined && <span className="disclosure-count">{count}</span>}
      </summary>
      <div className="disclosure-body">{children}</div>
    </details>
  )
}

export interface KvItem {
  label: string
  value: ReactNode
  mono?: boolean
  problem?: boolean
  title?: string
}

export function KvList({ items }: { items: KvItem[] }) {
  return (
    <div className="kv-list">
      {items.map((item, index) => (
        <div key={`${item.label}-${index}`} className="kv-row">
          <span className="kv-label">{item.label}</span>
          <span
            className={`kv-value ${item.mono ? 'mono' : ''} ${item.problem ? 'problem' : ''}`.trim()}
            title={item.title}
          >
            {item.value}
          </span>
        </div>
      ))}
    </div>
  )
}

export function EmptyState({ title, description, action }: {
  title?: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      {title && <div className="empty-state-title">{title}</div>}
      <p>{description}</p>
      {action}
    </div>
  )
}
