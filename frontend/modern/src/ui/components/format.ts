/** Shared pure display formatting helpers. */

const pad = (n: number) => String(n).padStart(2, '0')

export function formatTime(iso: string | null, withDate = true): string {
  if (!iso) return '—'
  const d = new Date(iso)
  const clock = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  return withDate ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${clock}` : clock
}

export function formatShortClock(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  const now = new Date()
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return sameDay ? hm : `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${hm}`
}

/** Local human-readable timestamp for technical details: "12 月 9 日 06:17:59" (with year if different). */
export function formatLocalDateTime(iso: string | null, now = new Date()): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return iso
  const clock = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  const datePart = d.getFullYear() === now.getFullYear()
    ? `${d.getMonth() + 1} 月 ${d.getDate()} 日`
    : `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`
  return `${datePart} ${clock}`
}

/** Friendly relative day + clock: "今天 13:16", "昨天 13:16", "12 月 6 日 09:20". */
export function formatFriendlyDateTime(iso: string | null, now = new Date()): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return '—'
  const keyOf = (x: Date) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
  const key = keyOf(d)
  const today = keyOf(now)
  const yesterday = keyOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (key === today) return `今天 ${hm}`
  if (key === yesterday) return `昨天 ${hm}`
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${hm}`
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 ${hm}`
}

export function formatDuration(startIso: string, endIso: string | null): string {
  const start = new Date(startIso).getTime()
  const end = endIso ? new Date(endIso).getTime() : Date.now()
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return '—'
  const sec = Math.floor((end - start) / 1000)
  if (sec < 60) return `${sec} 秒`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min} 分 ${sec % 60} 秒`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} 小时 ${min % 60} 分`
  const days = Math.floor(hr / 24)
  return `${days} 天 ${hr % 24} 小时`
}

export function shortLink(link: string): string {
  const port = link.match(/-usb-\d+:([\d.]+):/)?.[1]
  return port ? `USB ${port}` : link.split('/').at(-1) ?? link
}

export function shortenLinks(text: string): string {
  return text.replace(/\/dev\/serial\/by-path\/\S+/g, link => shortLink(link))
}

export function isAgentHolder(holder: string): boolean {
  return holder.startsWith('claude:') || holder.startsWith('mcp:') || holder.startsWith('agent:')
}

/** Display name for a holder: "你" when it matches the viewer, friendly agent label for claude/mcp/agent, stripped user: otherwise. */
export function displayHolder(holder: string, you?: string): { label: string, tooltip?: string, isAgent: boolean, isYou: boolean } {
  if (you && holder === you) return { label: '你', isAgent: false, isYou: true }
  if (holder.startsWith('claude:')) return { label: 'Claude', tooltip: holder, isAgent: true, isYou: false }
  if (holder.startsWith('mcp:')) return { label: 'MCP', tooltip: holder, isAgent: true, isYou: false }
  if (holder.startsWith('agent:')) return { label: 'Agent', tooltip: holder, isAgent: true, isYou: false }
  if (holder.startsWith('user:')) return { label: holder.slice(5), isAgent: false, isYou: false }
  return { label: holder, isAgent: false, isYou: false }
}

/** Raw short name without "你" substitution (useful for the topbar user button). */
export function shortHolder(holder: string): string {
  if (holder.startsWith('claude:')) return 'Claude'
  if (holder.startsWith('mcp:')) return 'MCP'
  if (holder.startsWith('agent:')) return 'Agent'
  return holder.startsWith('user:') ? holder.slice(5) : holder
}
