/** Marketplace view: category filter tabs, SearchField and grouped list of modules across all enabled sources. */
import { useMemo, useState } from 'react'
import type { MarketModule } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button, EmptyState, GroupedList, Panel, Row, SearchField } from '../../components/index.ts'
import { moduleCategoryLabel, moduleIcon } from './moduleHelpers.tsx'
import { filterMarketModules } from './moduleDiscovery.ts'

export function MarketList({
  market,
  loading,
  onPickSource,
  onOpenSources,
  onReload,
}: {
  market: MarketModule[]
  loading: boolean
  onPickSource: (item: MarketModule) => void
  onOpenSources: () => void
  onReload: () => Promise<void>
}) {
  const { busy, run } = useShell()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('all')

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of market) {
      const cat = item.category || 'other'
      counts.set(cat, (counts.get(cat) ?? 0) + 1)
    }
    return [
      { key: 'all', label: moduleCategoryLabel('all'), count: market.length },
      ...[...counts.entries()].map(([key, count]) => ({
        key,
        label: moduleCategoryLabel(key),
        count,
      })),
    ]
  }, [market])

  const activeCategory = categories.some(c => c.key === category) ? category : 'all'

  const filtered = useMemo(() => filterMarketModules(market, query, activeCategory), [market, query, activeCategory])

  const hasFilter = Boolean(query.trim() || activeCategory !== 'all')

  return (
    <div className="stack-16">
      <div className="mod-toolbar">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="搜索模块名称、说明或契约…"
          label="搜索模块市场"
        />
      </div>

      {market.length > 0 && (
        <div className="mod-cat-tabs" role="tablist" aria-label="按分类筛选模块市场">
          {categories.map(cat => (
            <button
              key={cat.key}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat.key}
              className={`mod-cat-tab ${activeCategory === cat.key ? 'active' : ''}`.trim()}
              onClick={() => setCategory(cat.key)}
            >
              <span>{cat.label}</span>
              <span className="mod-cat-count">{cat.count}</span>
            </button>
          ))}
        </div>
      )}

      {loading && market.length === 0 ? (
        <Panel>
          <EmptyState description="正在加载模块市场…" />
        </Panel>
      ) : filtered.length === 0 ? (
        <Panel>
          <EmptyState
            title={hasFilter ? '没有匹配的模块' : '模块市场为空'}
            description={hasFilter ? '换个分类或关键词试试，或清空筛选条件。' : '还没有从来源发现模块，可以前往「来源」检查并同步。'}
            action={hasFilter
              ? <Button onClick={() => { setQuery(''); setCategory('all') }}>清空筛选</Button>
              : <Button onClick={onOpenSources}>查看来源</Button>}
          />
        </Panel>
      ) : (
        <Panel>
          <GroupedList>
            {filtered.map(item => {
              const multiSource = item.sources.length > 1
              const primarySource = item.sources[0]!
              const boundSource = item.installed?.sourceId
                ? item.sources.find(s => s.sourceId === item.installed?.sourceId) ?? primarySource
                : primarySource
              const hasUpdate = Boolean(item.installed && boundSource.latestVersion !== item.installed.version)

              const handleAction = () => {
                if (multiSource) {
                  onPickSource(item)
                  return
                }
                const verb = hasUpdate ? '更新' : '安装'
                void run(`已${verb} ${item.name}`, async () => {
                  await api.installModule({
                    id: item.id,
                    sourceId: boundSource.sourceId,
                    version: boundSource.latestVersion,
                  })
                  await onReload()
                })
              }

              return (
                <Row key={item.id} className="mod-row" data-market-id={item.id}>
                  <span className="module-icon">{moduleIcon(item.category, item.id)}</span>
                  <div className="mod-row-main">
                    <div className="mod-row-title-line">
                      <span className="mod-row-name">{item.name}</span>
                      <span className="mod-row-ver mono">v{item.latestVersion}</span>
                    </div>
                    <div className="mod-row-desc">{item.description || '暂无说明。'}</div>
                  </div>
                  <div className="mod-row-actions">
                    {!item.installed ? (
                      <Button variant="primary" disabled={busy} onClick={handleAction}>
                        安装
                      </Button>
                    ) : hasUpdate ? (
                      <Button variant="primary" disabled={busy} onClick={handleAction}>
                        更新
                      </Button>
                    ) : (
                      <Button disabled>已安装</Button>
                    )}
                  </div>
                </Row>
              )
            })}
          </GroupedList>
        </Panel>
      )}
    </div>
  )
}
