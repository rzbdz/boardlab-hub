/** Folds bursts of consecutive standalone actions by the same actor on the same day within 10 minutes. */
import type { Action } from '../../../shared/types.ts'
import { formatLocalDateTime, formatTime, type KvItem } from '../../components/index.ts'
import {
  ACTION_LABELS,
  actorMeta,
  actorPrefix,
  buildStandaloneTitle,
  clockHM,
  dayInfo,
  formatActionDetail,
  parseModuleInstall,
  parseSourceDetail,
  type HistoryEntry,
  type HistoryStep,
} from './historyFormat.ts'

const BURST_WINDOW_MS = 10 * 60_000

function summarizeNames(names: string[]): string {
  const unique = [...new Set(names.filter(Boolean))]
  if (unique.length <= 2) return unique.join('、')
  return `${unique.slice(0, 2).join('、')} 等`
}

function sameDayAndWindow(a: Action, b: Action): boolean {
  if (a.actor !== b.actor) return false
  if (dayInfo(a.at).key !== dayInfo(b.at).key) return false
  return Math.abs(new Date(b.at).getTime() - new Date(a.at).getTime()) <= BURST_WINDOW_MS
}

function buildSingleActionEntry(action: Action, you: string): HistoryEntry {
  const meta = actorMeta(action.actor, you)
  const title = buildStandaloneTitle(action, meta.actorLabel)
  const plainDetail = formatActionDetail(action)
  const okMessage = action.ok && action.message ? action.message : ''
  const summary = [plainDetail, okMessage].filter(Boolean).join('，')
  const errorSummary = !action.ok ? (action.message || '执行失败') : ''

  const steps: HistoryStep[] = [
    {
      key: `standalone-${action.id}`,
      time: formatTime(action.at, false),
      action: ACTION_LABELS[action.kind] ?? action.kind,
      detail: plainDetail || undefined,
      error: !action.ok ? (action.message ?? '执行失败') : undefined,
      fail: !action.ok,
    },
  ]

  const techDetails: KvItem[] = [
    { label: '事件 ID', value: `#${action.id}`, mono: true },
    { label: '类型', value: action.kind, mono: true },
    { label: '操作者', value: action.actor, mono: true },
    { label: '目标', value: action.board ?? '系统', mono: !!action.board },
    { label: '时间', value: formatLocalDateTime(action.at) },
    { label: '结果', value: action.ok ? '成功' : '失败', problem: !action.ok },
    ...(action.detail && action.detail !== plainDetail ? [{ label: '原始详情', value: action.detail, mono: true }] : []),
  ]

  const searchText = [
    title, summary, errorSummary, action.kind, action.actor, action.board ?? '', action.detail ?? '', action.message ?? '',
  ].join(' ').toLowerCase()

  return {
    id: `action:${action.id}`,
    kind: 'action',
    timestamp: action.at,
    clock: clockHM(action.at),
    actor: action.actor,
    actorKey: meta.actorKey,
    actorLabel: meta.actorLabel,
    avatarKind: meta.avatarKind,
    avatarName: meta.avatarName,
    board: action.board,
    title,
    summary,
    errorSummary,
    rightLabel: '',
    active: false,
    hasFailure: !action.ok,
    steps,
    techDetails,
    searchText,
  }
}

function buildSourceSaveAndSyncEntry(save: Action, sync: Action, you: string): HistoryEntry {
  const meta = actorMeta(save.actor, you)
  const who = actorPrefix(meta.actorLabel)
  const sourceId = parseSourceDetail(save.detail)?.id ?? parseSourceDetail(sync.detail)?.id ?? ''
  const syncExtra = parseSourceDetail(sync.detail)?.extra ?? ''
  const title = sourceId ? `${who}添加并同步了模块源 ${sourceId}` : `${who}添加并同步了模块源`

  const failed = [save, sync].filter(a => !a.ok)
  const summary = sync.ok && syncExtra ? `已同步，共 ${syncExtra}` : ''
  const errorSummary = failed.length ? `${failed.length} 次失败` : ''

  const steps: HistoryStep[] = [save, sync].map(act => ({
    key: `step-${act.id}`,
    time: formatTime(act.at, false),
    action: ACTION_LABELS[act.kind] ?? act.kind,
    detail: formatActionDetail(act) || undefined,
    error: !act.ok ? (act.message ?? '执行失败') : undefined,
    fail: !act.ok,
  }))

  const techDetails: KvItem[] = [
    { label: '事件 ID', value: `#${save.id}、#${sync.id}`, mono: true },
    { label: '操作者', value: save.actor, mono: true },
    { label: '时间', value: formatLocalDateTime(sync.at) },
    ...(save.detail ? [{ label: '模块源地址', value: save.detail, mono: true }] : []),
  ]

  const searchText = [
    title, summary, errorSummary, save.actor, save.detail ?? '', sync.detail ?? '',
  ].join(' ').toLowerCase()

  return {
    id: `action-group:${save.id}-${sync.id}`,
    kind: 'action',
    timestamp: sync.at,
    clock: clockHM(sync.at),
    actor: save.actor,
    actorKey: meta.actorKey,
    actorLabel: meta.actorLabel,
    avatarKind: meta.avatarKind,
    avatarName: meta.avatarName,
    board: null,
    title,
    summary,
    errorSummary,
    rightLabel: '',
    active: false,
    hasFailure: failed.length > 0,
    steps,
    techDetails,
    searchText,
  }
}

function buildBurstEntry(actions: Action[], you: string): HistoryEntry {
  const first = actions[0]!
  const last = actions[actions.length - 1]!
  const meta = actorMeta(first.actor, you)
  const who = actorPrefix(meta.actorLabel)
  const kind = first.kind
  const label = ACTION_LABELS[kind] ?? kind

  let title = `${who}${label}（${actions.length} 次）`
  let summary = ''

  if (kind === 'add') {
    title = `${who}登记了 ${actions.length} 块板子`
    summary = summarizeNames(actions.map(a => a.board ?? '').filter(Boolean))
  } else if (kind === 'module-install') {
    const parsed = actions.map(a => parseModuleInstall(a.detail))
    const sources = new Set(parsed.map(p => p?.source).filter((s): s is string => !!s))
    if (sources.size === 1) {
      const onlySource = [...sources][0]!
      title = `${who}从 ${onlySource} 安装了 ${actions.length} 个模块`
    } else {
      title = `${who}安装了 ${actions.length} 个模块`
    }
    summary = summarizeNames(parsed.map(p => p?.id ?? '').filter(Boolean))
  } else {
    summary = summarizeNames(actions.map(a => a.board || formatActionDetail(a)).filter(Boolean))
  }

  const failCount = actions.filter(a => !a.ok).length
  const errorSummary = failCount > 0 ? `${failCount} 次失败` : ''

  const steps: HistoryStep[] = actions.map(act => {
    const plain = formatActionDetail(act)
    const detail = act.board && kind === 'add'
      ? [act.board, plain].filter(Boolean).join('，')
      : plain || act.board || undefined
    return {
      key: `burst-${act.id}`,
      time: formatTime(act.at, false),
      action: label,
      detail,
      error: !act.ok ? (act.message ?? '执行失败') : undefined,
      fail: !act.ok,
    }
  })

  const techDetails: KvItem[] = [
    { label: '事件 ID', value: `#${first.id} – #${last.id}（共 ${actions.length} 条）`, mono: true },
    { label: '类型', value: kind, mono: true },
    { label: '操作者', value: first.actor, mono: true },
    { label: '开始时间', value: formatLocalDateTime(first.at) },
    { label: '结束时间', value: formatLocalDateTime(last.at) },
  ]

  const searchText = [
    title,
    summary,
    errorSummary,
    kind,
    first.actor,
    ...actions.map(a => `${a.board ?? ''} ${a.detail ?? ''} ${a.message ?? ''}`),
  ].join(' ').toLowerCase()

  return {
    id: `action-group:${first.id}-${last.id}`,
    kind: 'action',
    timestamp: last.at,
    clock: clockHM(last.at),
    actor: first.actor,
    actorKey: meta.actorKey,
    actorLabel: meta.actorLabel,
    avatarKind: meta.avatarKind,
    avatarName: meta.avatarName,
    board: actions.every(a => a.board && a.board === first.board) ? first.board : null,
    relatedBoards: [...new Set(actions.flatMap(action => action.board ? [action.board] : []))],
    title,
    summary,
    errorSummary,
    rightLabel: '',
    active: false,
    hasFailure: failCount > 0,
    steps,
    techDetails,
    searchText,
  }
}

export function foldStandaloneActions(standalone: Action[], you: string): HistoryEntry[] {
  const chronological = [...standalone].sort((a, b) => a.id - b.id)
  const entries: HistoryEntry[] = []

  let i = 0
  while (i < chronological.length) {
    const cur = chronological[i]!
    const next = chronological[i + 1]

    // Fold module-source-save followed immediately by module-source-sync for the same source within 10 minutes.
    if (
      cur.kind === 'module-source-save'
      && next?.kind === 'module-source-sync'
      && sameDayAndWindow(cur, next)
      && parseSourceDetail(cur.detail)?.id === parseSourceDetail(next.detail)?.id
    ) {
      entries.push(buildSourceSaveAndSyncEntry(cur, next, you))
      i += 2
      continue
    }

    // Fold consecutive standalone actions of the same kind by the same actor on the same day within 10 minutes.
    const burst = [cur]
    let j = i + 1
    while (j < chronological.length) {
      const candidate = chronological[j]!
      if (candidate.kind !== cur.kind || !sameDayAndWindow(burst[burst.length - 1]!, candidate)) break
      burst.push(candidate)
      j += 1
    }

    if (burst.length >= 2) {
      entries.push(buildBurstEntry(burst, you))
    } else {
      entries.push(buildSingleActionEntry(cur, you))
    }
    i = j
  }

  return entries
}
