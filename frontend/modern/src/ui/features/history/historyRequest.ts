import type { HistoryResponse } from '../../../shared/types.ts'
import { api } from '../../api.ts'

export const HISTORY_PAGE_STEP = 50
const HISTORY_LIMIT = 1000

export interface HistorySnapshot {
  data: HistoryResponse | null
  loadedLimit: number
  status: 'loading' | 'ready' | 'error'
}

export function nextHistoryLimit(snapshot: HistorySnapshot): number | null {
  return snapshot.data?.hasMore && snapshot.loadedLimit < HISTORY_LIMIT
    ? Math.min(snapshot.loadedLimit + HISTORY_PAGE_STEP, HISTORY_LIMIT)
    : null
}

export async function requestHistory(
  limit: number,
  signal: AbortSignal,
  publish: (update: (previous: HistorySnapshot) => HistorySnapshot) => void,
): Promise<void> {
  publish(previous => ({ ...previous, status: 'loading' }))
  try {
    const data = await api.history(limit)
    if (!signal.aborted) publish(() => ({ data, loadedLimit: limit, status: 'ready' }))
  } catch {
    if (!signal.aborted) publish(previous => ({ ...previous, status: 'error' }))
  }
}
