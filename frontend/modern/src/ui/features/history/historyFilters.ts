import type { HistoryEntry } from './historyModel.ts'

export interface HistoryFilters {
  query: string
  kind: HistoryEntry['kind'] | ''
  board: string
  actor: string
  failed: boolean
}

export const emptyHistoryFilters: HistoryFilters = { query: '', kind: '', board: '', actor: '', failed: false }

export function historyBoards(entry: HistoryEntry): string[] {
  return entry.relatedBoards ?? (entry.board ? [entry.board] : [])
}

export function filterHistory(entries: HistoryEntry[], filters: HistoryFilters): HistoryEntry[] {
  const terms = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return entries.filter(entry =>
    (!filters.kind || entry.kind === filters.kind)
    && (!filters.board || historyBoards(entry).includes(filters.board))
    && (!filters.actor || entry.actorKey === filters.actor)
    && (!filters.failed || entry.hasFailure)
    && terms.every(term => entry.searchText.includes(term)),
  )
}
