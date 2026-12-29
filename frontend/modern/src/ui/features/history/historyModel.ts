/** Folds leases, scans and standalone actions into day-grouped history entries. */
import type { Action, HistoryResponse, Lease, Scan } from '../../../shared/types.ts'
import {
  displayHolder,
  formatDuration,
  formatLocalDateTime,
  formatTime,
  shortLink,
  shortenLinks,
  type KvItem,
} from '../../components/index.ts'
import { foldStandaloneActions } from './historyFold.ts'
import {
  ACTION_LABELS,
  actorMeta,
  actorPrefix,
  clockHM,
  dayInfo,
  isScanInternalLease,
  parseThief,
  spacedName,
  type HistoryDayGroup,
  type HistoryEntry,
  type HistoryStep,
} from './historyFormat.ts'

export type { HistoryDayGroup, HistoryEntry, HistoryStep } from './historyFormat.ts'

const LEASE_ACTION_KINDS = new Set(['lock', 'unlock', 'reset', 'fastboot', 'send', 'stage', 'boot'])

function buildLeaseSteps(lease: Lease, folded: Action[], thiefReason: string): HistoryStep[] {
  const steps: HistoryStep[] = [
    {
      key: `start-${lease.id}`,
      time: formatTime(lease.startedAt, false),
      action: '拿锁',
      detail: lease.purpose || undefined,
    },
  ]

  const chronological = [...folded].sort((a, b) => a.id - b.id)
  let sendCount = 0
  let sendFirstTime = ''
  const flushSends = (suffix: string) => {
    if (!sendCount) return
    steps.push({
      key: `sends-${lease.id}-${suffix}`,
      time: sendFirstTime,
      action: '串口输入',
      detail: `共 ${sendCount} 条`,
    })
    sendCount = 0
    sendFirstTime = ''
  }

  for (const act of chronological) {
    if (act.kind === 'lock' || act.kind === 'unlock' || act.kind === 'steal') continue
    if (act.kind === 'send' && act.ok) {
      if (!sendCount) sendFirstTime = formatTime(act.at, false)
      sendCount += 1
      continue
    }
    flushSends(String(act.id))
    steps.push({
      key: `act-${act.id}`,
      time: formatTime(act.at, false),
      action: ACTION_LABELS[act.kind] ?? act.kind,
      detail: act.detail ? shortenLinks(act.detail) : undefined,
      error: !act.ok ? (act.message ?? '执行失败') : undefined,
      fail: !act.ok,
    })
  }
  flushSends('end')

  if (lease.status === 'released' && lease.endedAt) {
    steps.push({
      key: `end-${lease.id}`,
      time: formatTime(lease.endedAt, false),
      action: '放锁',
      detail: lease.endReason || '主动释放',
    })
  } else if (lease.status === 'stolen' && lease.endedAt) {
    steps.push({
      key: `end-${lease.id}`,
      time: formatTime(lease.endedAt, false),
      action: '被抢锁',
      detail: thiefReason || lease.endReason || undefined,
      fail: true,
    })
  }

  return steps
}

function buildLeaseEntry(lease: Lease, folded: Action[], stealAction: Action | undefined, you: string): HistoryEntry {
  const meta = actorMeta(lease.holder, you)
  const who = actorPrefix(meta.actorLabel)
  const isStolen = lease.status === 'stolen'
  const purpose = lease.purpose.trim()
  const title = purpose === '抢锁'
    ? `${who}抢锁使用了 ${lease.board}`
    : purpose
      ? `${who}用 ${lease.board} 做 ${purpose}`
      : `${who}使用了 ${lease.board}`

  const counts = { boot: 0, stage: 0, fastboot: 0, reset: 0, send: 0 }
  let failCount = 0
  for (const act of folded) {
    if (act.kind === 'lock' || act.kind === 'unlock' || act.kind === 'steal') continue
    if (!act.ok) failCount += 1
    if (act.kind === 'boot') counts.boot += 1
    else if (act.kind === 'stage') counts.stage += 1
    else if (act.kind === 'fastboot') counts.fastboot += 1
    else if (act.kind === 'reset') counts.reset += 1
    else if (act.kind === 'send') counts.send += 1
  }

  const summaryParts: string[] = []
  if (counts.boot) summaryParts.push(`内存启动 ${counts.boot} 次`)
  if (counts.stage) summaryParts.push(`加载镜像 ${counts.stage} 次`)
  if (counts.fastboot) summaryParts.push(`fastboot ${counts.fastboot} 次`)
  if (counts.reset) summaryParts.push(`复位 ${counts.reset} 次`)
  if (counts.send) summaryParts.push(`串口输入 ${counts.send} 条`)

  const errorParts: string[] = []
  if (failCount > 0) errorParts.push(`${failCount} 次失败`)
  const { thief, reason: thiefReason } = isStolen ? parseThief(lease, stealAction) : { thief: null, reason: '' }
  if (isStolen) {
    if (thief) {
      const thiefLabel = displayHolder(thief, you).label
      errorParts.push(`被${spacedName(thiefLabel)}抢了锁`.replace(/\s+/g, ' '))
    } else {
      errorParts.push('被抢了锁')
    }
  }

  const steps = buildLeaseSteps(lease, folded, thiefReason)
  const techDetails: KvItem[] = [
    { label: '租约 ID', value: lease.id, mono: true },
    { label: '持有人', value: lease.holder, mono: true },
    { label: '板子', value: lease.board, mono: true },
    { label: '开始时间', value: formatLocalDateTime(lease.startedAt) },
    { label: '结束时间', value: lease.endedAt ? formatLocalDateTime(lease.endedAt) : '进行中' },
    ...(lease.endReason ? [{ label: '结束原因', value: lease.endReason }] : []),
  ]

  const searchText = [
    title,
    summaryParts.join(' '),
    errorParts.join(' '),
    lease.board,
    lease.holder,
    lease.purpose,
    ...steps.map(s => `${s.action} ${s.detail ?? ''} ${s.error ?? ''}`),
  ].join(' ').toLowerCase()

  return {
    id: `lease:${lease.id}`,
    kind: 'lease',
    timestamp: lease.startedAt,
    clock: clockHM(lease.startedAt),
    actor: lease.holder,
    actorKey: meta.actorKey,
    actorLabel: meta.actorLabel,
    avatarKind: meta.avatarKind,
    avatarName: meta.avatarName,
    board: lease.board,
    title,
    summary: summaryParts.join('，'),
    errorSummary: errorParts.join('，'),
    rightLabel: lease.status === 'held' ? '进行中' : formatDuration(lease.startedAt, lease.endedAt),
    active: lease.status === 'held',
    hasFailure: failCount > 0 || isStolen,
    steps,
    techDetails,
    searchText,
  }
}

function buildScanEntry(scan: Scan, you: string): HistoryEntry {
  const meta = actorMeta(scan.holder, you)
  const who = actorPrefix(meta.actorLabel)
  const title = `${who}扫描了槽位 ${scan.scope.join('、')}`
  const foundCount = scan.result.filter(r => r.chips.length > 0).length
  const summary = scan.status === 'running'
    ? '正在扫描'
    : scan.result.length > 0
      ? `检查 ${scan.result.length} 个槽位，发现 ${foundCount} 块板子`
      : ''
  const errorSummary = scan.status === 'failed'
    ? (scan.message || '扫描失败')
    : scan.status === 'cancelled'
      ? '已取消'
      : ''

  const steps: HistoryStep[] = scan.steps.map(step => ({
    key: `scan-${scan.id}-${step.seq}`,
    time: formatTime(step.at, false),
    action: step.slot !== null ? `槽位 ${step.slot}` : '扫描',
    detail: shortenLinks(step.summary),
  }))

  for (const row of scan.result) {
    const product = row.chips.find(c => c.product)?.product ?? (row.chips.length ? '型号未知' : '没有发现板子')
    const ports = row.chips
      .map(c => [c.serialPath ? shortLink(c.serialPath) : null, c.downloadUsbPath].filter(Boolean).join(' / '))
      .filter(Boolean)
      .join('，')
    steps.push({
      key: `scan-res-${scan.id}-${row.slot}`,
      time: formatTime(scan.finishedAt ?? scan.startedAt, false),
      action: `槽位 ${row.slot}`,
      detail: [product, row.board ? `已登记为 ${row.board}` : null, ports || null].filter(Boolean).join('，'),
    })
  }

  const techDetails: KvItem[] = [
    { label: '扫描 ID', value: scan.id, mono: true },
    { label: '发起人', value: scan.holder, mono: true },
    { label: '范围', value: `槽位 ${scan.scope.join('、')}` },
    { label: '状态', value: scan.status, mono: true },
    { label: '开始时间', value: formatLocalDateTime(scan.startedAt) },
    { label: '结束时间', value: scan.finishedAt ? formatLocalDateTime(scan.finishedAt) : '进行中' },
  ]

  const searchText = [
    title,
    summary,
    errorSummary,
    scan.holder,
    ...scan.result.map(r => `${r.board ?? ''} ${r.chips.map(c => c.product ?? '').join(' ')}`),
    ...steps.map(s => `${s.action} ${s.detail ?? ''}`),
  ].join(' ').toLowerCase()

  return {
    id: `scan:${scan.id}`,
    kind: 'scan',
    timestamp: scan.startedAt,
    clock: clockHM(scan.startedAt),
    actor: scan.holder,
    actorKey: meta.actorKey,
    actorLabel: meta.actorLabel,
    avatarKind: 'scan',
    avatarName: meta.avatarName,
    board: null,
    relatedBoards: [...new Set(scan.result.flatMap(row => row.board ? [row.board] : []))],
    title,
    summary,
    errorSummary,
    rightLabel: scan.status === 'running' ? '进行中' : formatDuration(scan.startedAt, scan.finishedAt),
    active: scan.status === 'running',
    hasFailure: scan.status === 'failed',
    steps,
    techDetails,
    searchText,
  }
}

export function buildHistoryEntries(data: HistoryResponse, you: string): HistoryEntry[] {
  const consumed = new Set<number>()
  const entries: HistoryEntry[] = []

  for (const lease of data.leases) {
    const startMs = new Date(lease.startedAt).getTime()
    const endMs = lease.endedAt ? new Date(lease.endedAt).getTime() : null
    const folded: Action[] = []
    let stealAction: Action | undefined
    for (const act of data.actions) {
      if (consumed.has(act.id) || act.board !== lease.board) continue
      const actMs = new Date(act.at).getTime()
      if (actMs < startMs - 2_000) continue
      if (endMs !== null && actMs > endMs + 2_000) continue
      if (act.actor === lease.holder && LEASE_ACTION_KINDS.has(act.kind)) {
        if (act.kind === 'unlock' && endMs !== null && Math.abs(actMs - endMs) > 2_000) continue
        if (act.kind !== 'unlock' && act.kind !== 'lock' && endMs !== null && actMs > endMs) continue
        folded.push(act)
        consumed.add(act.id)
      } else if (
        lease.status === 'stolen'
        && act.kind === 'steal'
        && endMs !== null
        && Math.abs(actMs - endMs) <= 2_000
        && (!act.message || act.message.includes(lease.holder))
      ) {
        stealAction = act
        consumed.add(act.id)
      }
    }
    if (isScanInternalLease(lease, data.scans)) continue
    entries.push(buildLeaseEntry(lease, folded, stealAction, you))
  }

  for (const scan of data.scans) {
    const scanStartMs = new Date(scan.startedAt).getTime()
    for (const act of data.actions) {
      if (consumed.has(act.id)) continue
      if ((act.kind === 'scan-end' || act.kind === 'scan-cancel') && act.detail === scan.id) {
        consumed.add(act.id)
      } else if (
        act.kind === 'scan'
        && act.actor === scan.holder
        && Math.abs(new Date(act.at).getTime() - scanStartMs) <= 2_000
      ) {
        consumed.add(act.id)
      }
    }
    entries.push(buildScanEntry(scan, you))
  }

  const standalone = data.actions.filter(act => !consumed.has(act.id))
  entries.push(...foldStandaloneActions(standalone, you))

  entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  return entries
}

export function groupHistoryByDay(entries: HistoryEntry[]): HistoryDayGroup[] {
  const now = new Date()
  const map = new Map<string, HistoryDayGroup>()
  for (const entry of entries) {
    const { key, label } = dayInfo(entry.timestamp, now)
    let group = map.get(key)
    if (!group) {
      group = { key, label, entries: [] }
      map.set(key, group)
    }
    group.entries.push(entry)
  }
  return [...map.values()]
}
