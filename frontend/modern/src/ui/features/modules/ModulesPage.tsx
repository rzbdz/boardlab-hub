/** Modules page: Segmented 已安装 / 模块市场 / 来源 synced with URL hash, module sheet and dialogs. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { MarketModule, ModuleSource } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button, IconRefresh, Segmented, type SegmentedOption } from '../../components/index.ts'
import { InstalledGrid } from './InstalledGrid.tsx'
import { LocalInstallDialog } from './LocalInstallDialog.tsx'
import { MarketList } from './MarketList.tsx'
import { findUpdateOffer } from './moduleHelpers.tsx'
import { ModuleSheet } from './ModuleSheet.tsx'
import { SourceFormDialog } from './SourceFormDialog.tsx'
import { SourcePickerDialog } from './SourcePickerDialog.tsx'
import { SourcesList } from './SourcesList.tsx'

type ModulesTab = 'installed' | 'market' | 'sources'

function parseTab(subRoute: string): ModulesTab {
  if (subRoute === 'market' || subRoute === 'sources') return subRoute
  return 'installed'
}

export function ModulesPage() {
  const { state, modules, busy, refreshKey, subRoute, run, toast, navigate, refresh } = useShell()
  const activeTab = parseTab(subRoute)

  const [sources, setSources] = useState<ModuleSource[]>([])
  const [market, setMarket] = useState<MarketModule[]>([])
  const [marketLoading, setMarketLoading] = useState(true)
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null)
  const [localDialogOpen, setLocalDialogOpen] = useState(false)
  const [editingSource, setEditingSource] = useState<ModuleSource | 'new' | null>(null)
  const [pickerModule, setPickerModule] = useState<MarketModule | null>(null)

  const setTab = (next: ModulesTab) => {
    navigate('modules', next === 'installed' ? '' : next)
  }

  const loadMarketAndSources = useCallback(async (refreshRemote = false, silent = false) => {
    if (!silent) setMarketLoading(true)
    try {
      const [marketRes, sourcesRes] = await Promise.all([
        api.moduleMarket(refreshRemote),
        api.moduleSources(),
      ])
      setMarket(marketRes.modules)
      setSources(sourcesRes.sources)
    } catch (error) {
      if (!silent) toast((error as Error).message, true)
    } finally {
      if (!silent) setMarketLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadMarketAndSources(false)
  }, [loadMarketAndSources])

  useEffect(() => {
    if (refreshKey > 0) void loadMarketAndSources(false, true)
  }, [refreshKey, loadMarketAndSources])

  const reloadAll = useCallback(async (refreshRemote = false) => {
    await Promise.all([refresh(), loadMarketAndSources(refreshRemote)])
  }, [refresh, loadMarketAndSources])

  const marketById = useMemo(() => new Map(market.map(item => [item.id, item])), [market])
  const updateById = useMemo(
    () => new Map(state.updates.modules.map(item => [item.id, item])),
    [state.updates.modules],
  )
  const pendingModuleItems = useMemo(
    () => state.updates.modules.filter(item => !item.ignored),
    [state.updates.modules],
  )
  const pendingModuleUpdates = pendingModuleItems.length
  const selectedModule = selectedModuleId
    ? modules.find(mod => mod.manifest.id === selectedModuleId) ?? null
    : null
  const activeCount = modules.filter(mod => mod.enabled).length

  const tabOptions: Array<SegmentedOption<ModulesTab>> = [
    { key: 'installed', label: '已安装', count: modules.length },
    { key: 'market', label: '模块市场', count: market.length },
    { key: 'sources', label: '来源', count: sources.length },
  ]

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">模块</h1>
          <span className="page-sub">{activeCount} 个已启用</span>
        </div>
        <div className="mod-head-actions">
          {activeTab === 'sources' ? (
            <>
              <Button
                disabled={busy}
                onClick={() => void run('已同步全部来源', async () => {
                  await api.syncModuleSources()
                  await reloadAll(false)
                })}
              >
                同步全部
              </Button>
              <Button variant="primary" disabled={busy} onClick={() => setEditingSource('new')}>
                添加来源
              </Button>
            </>
          ) : (
            <>
              {pendingModuleUpdates > 1 && (
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() => void run(`已更新全部 ${pendingModuleUpdates} 个模块`, async () => {
                    const failed: string[] = []
                    for (const item of pendingModuleItems) {
                      try {
                        await api.installModule({
                          id: item.id,
                          sourceId: item.sourceId,
                          version: item.latestVersion,
                        })
                      } catch (err) {
                        failed.push(`${item.name}: ${(err as Error).message}`)
                      }
                    }
                    await reloadAll(false)
                    if (failed.length) {
                      throw new Error(`部分模块更新失败：${failed.join('；')}`)
                    }
                  })}
                >
                  全部更新（{pendingModuleUpdates}）
                </Button>
              )}
              {pendingModuleUpdates > 0 && (
                <Button
                  disabled={busy}
                  onClick={() => void run('已忽略本次所有更新', async () => {
                    await api.ignoreUpdates({ scope: 'all-modules' })
                    await reloadAll(false)
                  })}
                >
                  忽略本次所有更新
                </Button>
              )}
              <Button
                disabled={busy}
                onClick={() => void run('已同步全部来源', async () => {
                  await api.syncModuleSources()
                  await reloadAll(false)
                })}
              >
                <IconRefresh size={14} />
                同步
              </Button>
              <Button disabled={busy} onClick={() => setLocalDialogOpen(true)}>
                本地安装
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="mod-tabs-bar">
        <Segmented label="模块视图" options={tabOptions} value={activeTab} onChange={setTab} />
      </div>

      {activeTab === 'installed' && (
        <InstalledGrid
          modules={modules}
          market={market}
          updateById={updateById}
          onSelect={setSelectedModuleId}
          onOpenMarket={() => setTab('market')}
          onOpenLocal={() => setLocalDialogOpen(true)}
          onReload={() => reloadAll(false)}
        />
      )}

      {activeTab === 'market' && (
        <MarketList
          market={market}
          loading={marketLoading}
          onPickSource={setPickerModule}
          onOpenSources={() => setTab('sources')}
          onReload={() => reloadAll(false)}
        />
      )}

      {activeTab === 'sources' && (
        <SourcesList
          sources={sources}
          onAdd={() => setEditingSource('new')}
          onEdit={setEditingSource}
          onReload={() => reloadAll(false)}
        />
      )}

      {selectedModule && (
        <ModuleSheet
          module={selectedModule}
          updateOffer={findUpdateOffer(selectedModule, marketById)}
          updateIgnored={Boolean(updateById.get(selectedModule.manifest.id)?.ignored)}
          onClose={() => setSelectedModuleId(null)}
          onReload={() => reloadAll(false)}
        />
      )}

      {localDialogOpen && (
        <LocalInstallDialog
          onClose={() => setLocalDialogOpen(false)}
          onInstalled={async () => {
            setLocalDialogOpen(false)
            await reloadAll(false)
            setTab('installed')
          }}
        />
      )}

      {editingSource && (
        <SourceFormDialog
          source={editingSource === 'new' ? null : editingSource}
          onClose={() => setEditingSource(null)}
          onSaved={async () => {
            setEditingSource(null)
            await reloadAll(false)
          }}
        />
      )}

      {pickerModule && (
        <SourcePickerDialog
          module={pickerModule}
          onClose={() => setPickerModule(null)}
          onInstall={async (sourceId, version) => {
            const target = pickerModule
            setPickerModule(null)
            const verb = target.installed ? '更新' : '安装'
            await run(`已${verb} ${target.name}`, async () => {
              await api.installModule({ id: target.id, sourceId, version })
              await reloadAll(false)
            })
          }}
        />
      )}
    </div>
  )
}
