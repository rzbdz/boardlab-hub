/** Shared history types, action labels, plain-word detail formatters and date helpers. */
import type { Action, Lease, Scan } from '../../../shared/types.ts'
import { displayHolder, isAgentHolder, shortHolder, shortenLinks, type KvItem } from '../../components/index.ts'

export interface HistoryStep {
  key: string
  time: string
  action: string
  detail?: string
  error?: string
  fail?: boolean
}

export interface HistoryEntry {
  id: string
  kind: 'lease' | 'scan' | 'action'
  timestamp: string
  clock: string
  actor: string
  actorKey: string
  actorLabel: string
  avatarKind: 'human' | 'agent' | 'scan' | 'system'
  avatarName: string
  board: string | null
  relatedBoards?: string[]
  title: string
  summary: string
  errorSummary: string
  rightLabel: string
  active: boolean
  hasFailure: boolean
  steps: HistoryStep[]
  techDetails: KvItem[]
  searchText: string
}

export interface HistoryDayGroup {
  key: string
  label: string
  entries: HistoryEntry[]
}

export const ACTION_LABELS: Record<string, string> = {
  lock: '拿锁',
  unlock: '放锁',
  queue: '排队',
  unqueue: '退出排队',
  steal: '抢锁',
  reset: '复位',
  fastboot: '进入 fastboot',
  send: '串口输入',
  stage: '加载镜像',
  boot: '内存启动',
  flash: 'Fastboot 刷写',
  'fastboot-cmd': 'Fastboot 命令',
  scan: '开始扫描',
  'scan-end': '扫描结束',
  'scan-cancel': '取消扫描',
  'proposal-apply': '登记建议',
  'proposal-reject': '忽略建议',
  'ha-config': '配置 Home Assistant',
  'ha-test': '验证 Home Assistant',
  'slots-confirm': '确认槽位',
  'slots-sync': '同步槽位',
  'slot-save': '保存自定义槽位',
  'slot-remove': '删除自定义槽位',
  add: '登记板子',
  remove: '移除板子',
  edit: '编辑板子',
  'lab-config': '配置实验室',
  'lab-test': '验证实验室',
  'lab-sync': '同步实验室板子',
  'lab-add': '添加实验室板子',
  'lab-remove': '移除实验室板子',
  'module-config': '配置模块',
  'module-toggle': '切换模块',
  'module-enable': '启用模块',
  'module-disable': '禁用模块',
  'module-action': '执行模块动作',
  'module-mcp': '模块 MCP 调用',
  'module-install': '安装模块',
  'module-uninstall': '卸载模块',
  'module-reload': '重载模块',
  'module-file-upload': '替换模块文件',
  'module-file-restore': '恢复默认文件',
  'module-source-save': '保存模块源',
  'module-source-remove': '删除模块源',
  'module-source-sync': '同步模块源',
  'module-sync-config': '配置模块定时同步',
  'update-channel': '切换更新通道',
  'boardlab-upgrade': '升级 BoardLab',
  gate: '串口闸门',
  'console-restore': '恢复串口',
}

const pad = (n: number) => String(n).padStart(2, '0')
const RAW_URL_RE = /\b(?:file|https?):\/\/\S+/g

export function clockHM(iso: string): string {
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return '—'
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function dayInfo(iso: string, now = new Date()): { key: string, label: string } {
  const d = new Date(iso)
  const keyOf = (x: Date) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
  const key = keyOf(d)
  const today = keyOf(now)
  const yesterday = keyOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  if (key === today) return { key, label: '今天' }
  if (key === yesterday) return { key, label: '昨天' }
  if (d.getFullYear() === now.getFullYear()) return { key, label: `${d.getMonth() + 1} 月 ${d.getDate()} 日` }
  return { key, label: `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日` }
}

/** Adds a trailing space only when an actor name is ASCII/Latin (so "你登记了…" vs "lin 登记了…"). */
export function actorPrefix(label: string): string {
  return /[A-Za-z0-9]$/.test(label) ? `${label} ` : label
}

/** Puts spaces around ASCII names inside Chinese sentences. */
export function spacedName(label: string): string {
  return /^[A-Za-z0-9]/.test(label) ? ` ${label} ` : label
}

export function normalizeActorKey(actor: string): string {
  if (actor.startsWith('claude:')) return 'claude'
  if (actor.startsWith('mcp:')) return 'mcp'
  if (actor.startsWith('agent:')) return 'agent'
  return actor
}

export function actorMeta(actor: string, you: string): {
  actorKey: string
  actorLabel: string
  avatarKind: 'human' | 'agent' | 'system'
  avatarName: string
} {
  if (actor === 'boardd') {
    return { actorKey: 'boardd', actorLabel: '系统', avatarKind: 'system', avatarName: '系' }
  }
  const info = displayHolder(actor, you)
  return {
    actorKey: normalizeActorKey(actor),
    actorLabel: info.label,
    avatarKind: info.isAgent ? 'agent' : 'human',
    avatarName: info.isAgent ? 'C' : shortHolder(actor),
  }
}

export function parseModuleInstall(detail: string | null): { id: string, version: string | null, source: string | null, mode: string | null } | null {
  if (!detail) return null
  const reg = detail.match(/^([^\s@]+)@([^\s]+)\s*←\s*(.+)$/)
  if (reg) return { id: reg[1]!, version: reg[2]!, source: reg[3]!.trim(), mode: null }
  const local = detail.match(/^([^\s(]+)\s*\(([^)]+)\)$/)
  if (local) return { id: local[1]!, version: null, source: null, mode: local[2]!.trim() }
  return { id: detail.trim(), version: null, source: null, mode: null }
}

export function parseSourceDetail(detail: string | null): { id: string, extra: string | null } | null {
  if (!detail) return null
  const m = detail.match(/^([^\s(]+)\s*\(([^)]+)\)$/)
  if (m) return { id: m[1]!, extra: m[2]!.trim() }
  return { id: detail.trim(), extra: null }
}

/** Turns raw action details into plain user-facing Chinese without URLs or raw CSV lists. */
export function formatActionDetail(action: Action): string {
  const raw = action.detail?.trim() ?? ''
  if (!raw) return ''

  if (action.kind === 'module-install') {
    const parsed = parseModuleInstall(raw)
    if (parsed) {
      if (parsed.version && parsed.source) return `${parsed.id} ${parsed.version}，来自 ${parsed.source}`
      if (parsed.mode) return `${parsed.id}（${parsed.mode}）`
      return parsed.id
    }
  }

  if (action.kind === 'module-source-save') {
    const parsed = parseSourceDetail(raw)
    return parsed ? `模块源 ${parsed.id}` : ''
  }

  if (action.kind === 'module-source-sync') {
    const parsed = parseSourceDetail(raw)
    if (parsed) return parsed.extra ? `${parsed.id}，${parsed.extra}` : parsed.id
  }

  if (action.kind === 'slots-confirm' && /^\d+(?:,\s*\d+)*$/.test(raw)) {
    return `槽位 ${raw.split(',').map(s => s.trim()).join('、')}`
  }

  if (action.kind === 'ha-config') {
    return '已更新连接设置'
  }

  const cleaned = shortenLinks(raw).replace(RAW_URL_RE, '').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim()
  return cleaned
}

export function buildStandaloneTitle(action: Action, actorLabel: string): string {
  const who = actorPrefix(actorLabel)
  const label = ACTION_LABELS[action.kind] ?? action.kind
  if (action.board) {
    if (action.kind === 'queue') return `${who}排队等待 ${action.board}`
    if (action.kind === 'unqueue') return `${who}退出了 ${action.board} 的排队`
    if (action.kind === 'add') return `${who}登记了板子 ${action.board}`
    if (action.kind === 'remove') return `${who}移除了板子 ${action.board}`
    if (action.kind === 'edit') return `${who}编辑了 ${action.board}`
    if (action.kind === 'proposal-apply') return `${who}登记了扫描建议 ${action.board}`
    if (action.kind === 'proposal-reject') return `${who}忽略了扫描建议 ${action.board}`
    return `${who}对 ${action.board} 执行了${label}`
  }
  return `${who}${label}`
}

export function parseThief(lease: Lease, stealAction?: Action): { thief: string | null, reason: string } {
  if (stealAction) {
    return { thief: stealAction.actor, reason: stealAction.detail ?? '' }
  }
  const raw = lease.endReason ?? ''
  const sep = raw.indexOf('：')
  if (sep > 0) {
    return { thief: raw.slice(0, sep), reason: raw.slice(sep + 1) }
  }
  return { thief: null, reason: raw }
}

export function isScanInternalLease(lease: Lease, scans: Scan[]): boolean {
  if (!lease.purpose.startsWith('扫描 ')) return false
  const startMs = new Date(lease.startedAt).getTime()
  return scans.some(scan => {
    if (lease.purpose === `扫描 ${scan.id.slice(0, 8)}`) return true
    if (scan.holder !== lease.holder) return false
    const sStart = new Date(scan.startedAt).getTime()
    const sEnd = scan.finishedAt ? new Date(scan.finishedAt).getTime() : Date.now()
    return startMs >= sStart - 2_000 && startMs <= sEnd + 2_000
  })
}
