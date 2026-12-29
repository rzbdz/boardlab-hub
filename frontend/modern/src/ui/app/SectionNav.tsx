import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { IconChevronDown } from '../components/index.ts'
import type { SectionId } from './context.ts'
import { sectionHash, visibleTabCount } from './navigation.ts'

export interface NavItem {
  id: SectionId
  label: string
  icon: ReactNode
  badge: number | null
}

function TabLabel({ item }: { item: NavItem }) {
  return (
    <>
      {item.icon}
      <span className="nav-label">{item.label}</span>
      {item.badge !== null && item.badge > 0 && <span className="nav-count">{item.badge}</span>}
    </>
  )
}

export function SectionNav({ items, activeId }: { items: NavItem[], activeId: SectionId }) {
  const nav = useRef<HTMLElement>(null)
  const measure = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const popupId = useId()
  const [count, setCount] = useState(0)
  const [open, setOpen] = useState(false)
  const hasOverflow = count < items.length
  const overflowActive = items.slice(count).some(item => item.id === activeId)
  const expanded = hasOverflow && open

  useLayoutEffect(() => {
    const rail = nav.current!
    const ruler = measure.current!
    const update = () => {
      const sizes = Array.from(ruler.children, child => child.getBoundingClientRect().width)
      const more = sizes.pop() ?? 0
      const gap = Number.parseFloat(getComputedStyle(ruler).columnGap)
      setCount(visibleTabCount(sizes, rail.clientWidth, more, gap))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(rail)
    observer.observe(ruler)
    for (const child of ruler.children) observer.observe(child)
    return () => observer.disconnect()
  }, [items])

  useEffect(() => {
    if (!expanded) {
      setOpen(false)
      return
    }
    const onOutside = (event: PointerEvent) => {
      if (!nav.current?.contains(event.target as Node)) setOpen(false)
    }
    const onRoute = () => setOpen(false)
    document.addEventListener('pointerdown', onOutside)
    window.addEventListener('hashchange', onRoute)
    window.addEventListener('popstate', onRoute)
    return () => {
      document.removeEventListener('pointerdown', onOutside)
      window.removeEventListener('hashchange', onRoute)
      window.removeEventListener('popstate', onRoute)
    }
  }, [expanded])

  const link = (item: NavItem, inOverflow = false) => (
    <a
      key={item.id}
      className="nav-item"
      href={sectionHash(item.id)}
      aria-current={item.id === activeId ? 'page' : undefined}
      onClick={inOverflow ? event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        setOpen(false)
        trigger.current?.focus()
      } : undefined}
    >
      <TabLabel item={item} />
    </a>
  )

  return (
    <nav
      ref={nav}
      className="section-nav"
      aria-label="主导航"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && expanded) {
          event.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
        }
      }}
    >
      <div className="nav-measure" aria-hidden="true">
        <div className="nav-measure-row" ref={measure}>
          {items.map(item => <span key={item.id} className="nav-item"><TabLabel item={item} /></span>)}
          <span className="nav-item"><span>更多</span><IconChevronDown size={14} /></span>
        </div>
      </div>

      {items.slice(0, count).map(item => link(item))}
      {hasOverflow && (
        <div className="nav-overflow">
          <button
            ref={trigger}
            type="button"
            className="nav-item"
            aria-expanded={expanded}
            aria-controls={popupId}
            data-active={overflowActive || undefined}
            onClick={() => setOpen(value => !value)}
          >
            <span>更多</span><IconChevronDown size={14} />
          </button>
          <div id={popupId} className="nav-overflow-panel" hidden={!expanded}>
            {items.slice(count).map(item => link(item, true))}
          </div>
        </div>
      )}
    </nav>
  )
}
