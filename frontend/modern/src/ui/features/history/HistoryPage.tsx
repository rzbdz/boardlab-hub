import { useEffect, useMemo, useState } from 'react'
import { useShell } from '../../app/context.ts'
import { Button, EmptyState, IconChevronDown, Menu, Panel, SearchField, type MenuItem } from '../../components/index.ts'
import { HistoryEntryRow } from './HistoryEntryRow.tsx'
import { emptyHistoryFilters, filterHistory, historyBoards, type HistoryFilters } from './historyFilters.ts'
import { buildHistoryEntries, groupHistoryByDay, type HistoryEntry } from './historyModel.ts'
import { HISTORY_PAGE_STEP, nextHistoryLimit, requestHistory, type HistorySnapshot } from './historyRequest.ts'

const kindLabels: Record<HistoryEntry['kind'], string> = { lease: '用板记录', action: '独立操作', scan: '扫描记录' }
const kinds = Object.keys(kindLabels) as HistoryEntry['kind'][]

export function HistoryPage() {
  const { you, refreshKey, navigate } = useShell()
  const [limit, setLimit] = useState(HISTORY_PAGE_STEP)
  const [retry, setRetry] = useState(0)
  const [snapshot, setSnapshot] = useState<HistorySnapshot>({ data: null, loadedLimit: 0, status: 'loading' })
  const [filters, setFilters] = useState(emptyHistoryFilters)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    const controller = new AbortController()
    void requestHistory(limit, controller.signal, setSnapshot)
    return () => controller.abort()
  }, [limit, refreshKey, retry])

  const { data, status, loadedLimit } = snapshot
  const nextLimit = nextHistoryLimit(snapshot)
  const retryHistory = () => setRetry(previous => previous + 1)
  const entries = useMemo(() => (data ? buildHistoryEntries(data, you) : []), [data, you])
  const dayGroups = useMemo(() => groupHistoryByDay(filterHistory(entries, filters)), [entries, filters])

  const boardOptions = useMemo(() => [...new Set(entries.flatMap(historyBoards))].sort(), [entries])
  const actorOptions = useMemo(() => {
    const labels = new Map(entries.map(entry => [entry.actorKey, entry.actorLabel]))
    if (you) labels.set(you, '我的记录')
    return [...labels.entries()].sort((left, right) => left[1].localeCompare(right[1], 'zh-CN'))
  }, [entries, you])

  const activeFilters = [
    filters.kind && kindLabels[filters.kind],
    filters.failed && '只看失败',
    filters.board,
    filters.actor && (actorOptions.find(([key]) => key === filters.actor)?.[1] ?? filters.actor),
  ].filter(Boolean)
  const hasAnyFilter = Boolean(filters.query.trim() || activeFilters.length)
  const resetAll = () => setFilters(emptyHistoryFilters)
  const setFilter = <Key extends keyof HistoryFilters>(key: Key, value: HistoryFilters[Key]) => {
    setFilters(previous => ({ ...previous, [key]: value }))
  }

  const filterItems: MenuItem[] = [
    { kind: 'section', label: '记录类型' },
    { label: '全部类型', checked: !filters.kind, onSelect: () => setFilter('kind', '') },
    ...kinds.map(kind => ({ label: kindLabels[kind], checked: filters.kind === kind, onSelect: () => setFilter('kind', kind) })),
    { kind: 'separator' },
    { kind: 'section', label: '状态' },
    { label: '只看失败', checked: filters.failed, onSelect: () => setFilter('failed', !filters.failed) },
    { kind: 'separator' },
    { kind: 'section', label: '按板子' },
    { label: '全部板子', checked: !filters.board, onSelect: () => setFilter('board', '') },
    ...boardOptions.map(board => ({ label: board, checked: filters.board === board, onSelect: () => setFilter('board', board) })),
    { kind: 'separator' },
    { kind: 'section', label: '按操作者' },
    { label: '全部操作者', checked: !filters.actor, onSelect: () => setFilter('actor', '') },
    ...actorOptions.map(([actor, label]) => ({ label, checked: filters.actor === actor, onSelect: () => setFilter('actor', actor) })),
    ...(activeFilters.length ? [
      { kind: 'separator' as const },
      { label: '清除筛选', onSelect: () => setFilters(previous => ({ ...emptyHistoryFilters, query: previous.query })) },
    ] : []),
  ]

  const toggleExpand = (id: string) => {
    setExpanded(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">历史</h1>
          <p className="page-sub">查看谁在什么时候使用过板子，以及执行了哪些操作。</p>
        </div>
      </div>

      <div className="hist-toolbar">
        <SearchField
          value={filters.query}
          onChange={query => setFilter('query', query)}
          placeholder="搜索板子、人、用途或步骤"
          label="搜索历史记录"
        />
        <Menu
          items={filterItems}
          trigger={({ open, toggle, ref }) => (
            <Button ref={ref} variant={activeFilters.length ? 'primary' : 'secondary'} className="hist-filter-btn" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
              <span>{activeFilters.length ? `筛选（${activeFilters.length}）` : '筛选'}</span>
              <IconChevronDown size={14} />
            </Button>
          )}
        />
      </div>
      {activeFilters.length > 0 && (
        <div className="hist-filter-summary">
          <span>已筛选：{activeFilters.join('、')}</span>
          <Button variant="plain" onClick={resetAll}>重置搜索和筛选</Button>
        </div>
      )}

      {!data ? (
        <Panel>
          {status === 'error' ? (
            <div role="alert">
              <EmptyState title="无法加载历史记录" description="请检查工作台连接，然后重试。" action={<Button onClick={retryHistory}>重试</Button>} />
            </div>
          ) : <div role="status"><EmptyState description="正在加载历史记录…" /></div>}
        </Panel>
      ) : (
        <div className="stack-20">
          {status === 'error' && (
            <div className="hist-recovery">
              <span role="alert">{limit > loadedLimit ? '无法加载较早的记录。' : '无法刷新历史记录。'}当前仍显示上次加载的记录。</span>
              <Button onClick={retryHistory}>重试</Button>
            </div>
          )}
          {dayGroups.length === 0 && (
            <Panel>
              {hasAnyFilter ? (
                <EmptyState
                  title="没有匹配的历史记录"
                  description={nextLimit === null ? '请尝试修改搜索或清除筛选。' : '已加载的记录中没有匹配项。可以清除筛选，也可以继续查找较早的记录。'}
                  action={<Button onClick={resetAll}>清除搜索和筛选</Button>}
                />
              ) : (
                <EmptyState
                  title="还没有历史记录"
                  description="用板和操作完成后，可以在这里回顾记录。"
                  action={<Button onClick={() => navigate('boards')}>查看板子</Button>}
                />
              )}
            </Panel>
          )}
          {dayGroups.map(group => (
            <section key={group.key}>
              <div className="section-label">{group.label}</div>
              <Panel>
                {group.entries.map(entry => (
                  <HistoryEntryRow key={entry.id} entry={entry} expanded={expanded.has(entry.id)} onToggle={() => toggleExpand(entry.id)} />
                ))}
              </Panel>
            </section>
          ))}

          {nextLimit !== null && status !== 'error' && (
            <div className="hist-more">
              <Button disabled={status === 'loading' || limit > loadedLimit} onClick={() => setLimit(nextLimit)}>
                {limit > loadedLimit ? '正在加载较早的记录…' : '加载较早的记录'}
              </Button>
            </div>
          )}
          {data.hasMore && nextLimit === null && <p className="hist-limit">已达到历史记录的加载上限。</p>}
        </div>
      )}
    </div>
  )
}
