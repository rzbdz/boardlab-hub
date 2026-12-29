/** Centered modal Dialog for prompts, confirmations and pickers. */
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconButton } from './Button.tsx'
import { IconX } from './icons.tsx'

export function Dialog({
  title,
  description,
  size = 'sm',
  onClose,
  actions,
  children,
}: {
  title: string
  description?: string
  size?: 'sm' | 'md' | 'lg'
  onClose: () => void
  actions: ReactNode
  children?: ReactNode
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const sizeClass = size === 'sm' ? '' : `modal-${size}`

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className={`modal-card ${sizeClass}`.trim()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h2 className="modal-title">{title}</h2>
            {description && <p className="modal-desc">{description}</p>}
          </div>
          <IconButton label="关闭" onClick={onClose}>
            <IconX size={16} />
          </IconButton>
        </div>
        {children}
        <div className="modal-actions">{actions}</div>
      </div>
    </div>,
    document.body,
  )
}
