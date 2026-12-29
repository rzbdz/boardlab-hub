/** Installed modules view: category filter tabs and 2-column calm soft cards with icon, name, description and Switch. */
import { useMemo, useState, type KeyboardEvent } from 'react'
import type { MarketModule, ModuleInfo, ModuleUpdateItem } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button, EmptyState, Panel, SearchField, Switch } from '../../components/index.ts'
import { findConflictingEnabledModules, findUpdateOffer, localInstallBadge, moduleCategoryLabel, moduleIcon } from './moduleHelpers.tsx'
import { filterInstalledModules } from './moduleDiscovery.ts'

export function InstalledGrid({
  modules,
  market,
  updateById,
  onSelect,
  onOpenMarket,
  onOpenLocal,
  onReload,
}: {
  modules: ModuleInfo[]
  market: MarketModule[]
  updateById: Map<string, ModuleUpdateItem>
  onSelect: (id: string) => void
  onOpenMarket: () => void
  onOpenLocal: () => void
  onReload: () => Promise<void>
}) {
  const { busy, run } = useShell()
  const [category, setCategory] = useState<string>('all')
  const [query, setQuery] = useState('')
  const marketById = useMemo(() => new Map(market.map(item => [item.id, item])), [market])

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const mod of modules) {
      const cat = mod.manifest.category || 'other'
      counts.set(cat, (counts.get(cat) ?? 0) + 1)
    }
    return [
      { key: 'all', label: moduleCategoryLabel('all'), count: modules.length },
      ...[...counts.entries()].map(([key, count]) => ({
        key,
        label: moduleCategoryLabel(key),
        count,
      })),
    ]
  }, [modules])

  const activeCategory = categories.some(c => c.key === category) ? category : 'all'
  const filtered = useMemo(() => filterInstalledModules(modules, query, activeCategory), [modules, query, activeCategory])

  if (modules.length === 0) {
    return (
      <Panel>
        <EmptyState
          title="还没有已安装的模块"
          description="可以从模块市场安装，或通过本地安装接入本机模块目录。"
          action={(
            <div className="mod-empty-actions">
              <Button variant="primary" onClick={onOpenMarket}>去模块市场</Button>
              <Button onClick={onOpenLocal}>本地安装</Button>
            </div>
          )}
        />
      </Panel>
    )
  }

  const handleCardKey = (event: KeyboardEvent<HTMLDivElement>, id: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(id)
    }
  }

  return (
    <div className="stack-16">
      <div className="mod-toolbar">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="搜索已安装模块名称、说明或契约…"
          label="搜索已安装模块"
        />
      </div>

      <div className="mod-cat-tabs" role="tablist" aria-label="按分类筛选已安装模块">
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

      {filtered.length === 0 ? (
        <Panel>
          <EmptyState
            title="没有匹配的已安装模块"
            description="换个分类或关键词试试，或清空筛选条件。"
            action={<Button onClick={() => { setQuery(''); setCategory('all') }}>清空筛选</Button>}
          />
        </Panel>
      ) : (
        <div className="module-grid">
          {filtered.map(mod => {
            const m = mod.manifest
            const updateOffer = findUpdateOffer(mod, marketById)
            const isIgnored = Boolean(updateById.get(m.id)?.ignored)
            const showUpdateBadge = Boolean(updateOffer && !isIgnored)
            const localBadge = localInstallBadge(mod)
            return (
              <div
                key={m.id}
                className={`module-card ${mod.enabled ? '' : 'is-disabled'}`.trim()}
                role="button"
                tabIndex={0}
                data-module-id={m.id}
                onClick={() => onSelect(m.id)}
                onKeyDown={event => handleCardKey(event, m.id)}
              >
                <div className="module-card-top">
                  <div className="module-card-ident">
                    <span className={`module-icon ${mod.enabled ? '' : 'is-off'}`.trim()}>
                      {moduleIcon(m.category, m.id)}
                    </span>
                    <div className="module-title-wrap">
                      <span className="module-name">{m.name}</span>
                      {localBadge && (
                        <span className="module-local-mark" title={localBadge.title}>
                          {localBadge.label}
                        </span>
                      )}
                      {showUpdateBadge && updateOffer && (
                        <span
                          className="module-update-mark"
                          title={`可更新到 v${updateOffer.latestVersion}`}
                        >
                          可更新
                        </span>
                      )}
                    </div>
                  </div>
                  <Switch
                    checked={mod.enabled}
                    disabled={busy}
                    label={mod.enabled ? `停用 ${m.name}` : `启用 ${m.name}`}
                    onChange={next => {
                      const replaced = next ? findConflictingEnabledModules(modules, mod) : []
                      const msg = next
                        ? (replaced.length > 0 ? `已启用 ${m.name}（已自动停用 ${replaced.map(r => r.manifest.name).join('、')}）` : `已启用 ${m.name}`)
                        : `已停用 ${m.name}`
                      void run(msg, async () => {
                        await api.toggleModule(m.id, next)
                        await onReload()
                      })
                    }}
                  />
                </div>
                <p className="module-desc">{m.description || '暂无说明。'}</p>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
