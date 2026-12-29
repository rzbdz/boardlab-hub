import type { SectionId } from './context.ts'

export function parseHash(hash: string): { section: SectionId, subRoute: string } {
  const raw = hash.replace(/^#/, '')
  const slash = raw.indexOf('/')
  const section = slash < 0 ? raw : raw.slice(0, slash)
  return section
    ? { section, subRoute: slash < 0 ? '' : raw.slice(slash + 1) }
    : { section: 'boards', subRoute: '' }
}

export function sectionHash(section: SectionId, subRoute = ''): string {
  return subRoute ? `#${section}/${subRoute}` : `#${section}`
}

export function visibleTabCount(widths: number[], available: number, more: number, gap: number): number {
  if (widths.reduce((total, width) => total + width, 0) + Math.max(0, widths.length - 1) * gap <= available) {
    return widths.length
  }
  let used = more
  const firstHidden = widths.findIndex(width => {
    used += gap + width
    return used > available
  })
  return firstHidden < 0 ? widths.length : firstHidden
}
