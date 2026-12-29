/** Popover Menu component for `⋯` actions and filter pull-downs. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export type MenuItem =
  | { kind?: 'item', label: string, onSelect: () => void, danger?: boolean, checked?: boolean, disabled?: boolean, title?: string }
  | { kind: 'separator' }
  | { kind: 'section', label: string }

export function Menu({
  items,
  trigger,
  align = 'end',
}: {
  items: MenuItem[]
  trigger: (props: { open: boolean, toggle: () => void, ref: (el: HTMLElement | null) => void }) => ReactNode
  align?: 'start' | 'end'
}) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const [pos, setPos] = useState<{ top: number, left: number } | null>(null)

  useLayoutEffect(() => {
    if (!open || !anchorRef.current || !menuRef.current) return
    const rect = anchorRef.current.getBoundingClientRect()
    const mw = menuRef.current.offsetWidth
    const mh = menuRef.current.offsetHeight
    const rawLeft = align === 'end' ? rect.right - mw : rect.left
    const left = Math.min(Math.max(12, rawLeft), window.innerWidth - mw - 12)
    const top = rect.bottom + 6 + mh > window.innerHeight
      ? Math.max(12, rect.top - mh - 6)
      : rect.bottom + 6
    setPos({ top, left })
  }, [open, align, items.length])

  useEffect(() => {
    if (!open) { setPos(null); return }
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (menuRef.current?.contains(target) || anchorRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
        anchorRef.current?.focus()
      }
    }
    const onScroll = () => setOpen(false)
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onScroll)
    }
  }, [open])

  return (
    <>
      {trigger({
        open,
        toggle: () => setOpen(prev => !prev),
        ref: node => { anchorRef.current = node },
      })}
      {open && createPortal(
        <div
          ref={menuRef}
          className="popover-menu"
          role="menu"
          style={pos ? { top: pos.top, left: pos.left } : { top: -9999, left: -9999 }}
          onClick={event => event.stopPropagation()}
        >
          {items.map((item, index) => {
            if (item.kind === 'separator') return <div key={`sep-${index}`} className="menu-sep" role="separator" />
            if (item.kind === 'section') return <div key={`sec-${index}`} className="menu-section">{item.label}</div>
            return (
              <button
                key={`${item.label}-${index}`}
                type="button"
                role="menuitem"
                className={`menu-item ${item.danger ? 'danger' : ''}`.trim()}
                disabled={item.disabled}
                title={item.title}
                onClick={() => {
                  setOpen(false)
                  item.onSelect()
                }}
              >
                <span>{item.label}</span>
                {item.checked && <span className="menu-check">✓</span>}
              </button>
            )
          })}
        </div>,
        document.body,
      )}
    </>
  )
}
