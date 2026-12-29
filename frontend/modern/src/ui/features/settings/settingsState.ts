import type { BoardlabUpdateInfo } from '../../../shared/types.ts'
import { api } from '../../api.ts'

export function parseSyncInterval(text: string): number | null {
  const trimmed = text.trim()
  if (!/^[0-9]+$/.test(trimmed)) return null
  const minutes = Number(trimmed)
  return minutes >= 1 && minutes <= 43200 ? minutes : null
}

export async function checkBoardlabUpdate(): Promise<string> {
  const { boardlab } = await api.checkUpdates(false)
  if (boardlab.status === 'error') {
    throw new Error(boardlab.error || '检查 BoardLab 更新失败，请重试。')
  }
  if (boardlab.status === 'unknown') return '当前无法确认 BoardLab 是否有更新。'
  return '已完成 BoardLab 更新检查。'
}

function isSourceResult(value: unknown): value is { ok: boolean } {
  return typeof value === 'object' && value !== null && 'ok' in value && typeof value.ok === 'boolean'
}

export async function syncModuleSources(): Promise<string> {
  const result = await api.syncModuleSources()
  if (typeof result !== 'object' || result === null || !('results' in result)
      || !Array.isArray(result.results) || !result.results.every(isSourceResult)) {
    throw new Error('无法确认模块源同步结果，请重试。')
  }
  if (result.results.length === 0) return '没有已启用的模块源，无需同步。'

  const succeeded = result.results.filter(source => source.ok).length
  const failed = result.results.length - succeeded
  if (failed) {
    throw new Error(`模块源同步：${succeeded} 个成功，${failed} 个失败。请前往模块来源查看详情。`)
  }
  return `已同步 ${succeeded} 个模块源。`
}

export function formatSourceVersion(info: BoardlabUpdateInfo): string | null {
  if (!info.sourceTag) return info.sourceCommit
  return info.sourceCommit ? `${info.sourceTag} (${info.sourceCommit})` : info.sourceTag
}
