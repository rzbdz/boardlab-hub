/** Sources list view: name, address, sync time or red error, enabled Switch and ⋯ Menu. */
import type { ModuleSource } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import {
  Button,
  EmptyState,
  GroupedList,
  IconMore,
  Menu,
  Panel,
  Row,
  Switch,
  formatFriendlyDateTime,
  type MenuItem,
} from '../../components/index.ts'
import { middleTruncate, normalizeChineseParens } from './moduleHelpers.tsx'

export function SourcesList({
  sources,
  onAdd,
  onEdit,
  onReload,
}: {
  sources: ModuleSource[]
  onAdd: () => void
  onEdit: (source: ModuleSource) => void
  onReload: () => Promise<void>
}) {
  const { busy, run, confirm } = useShell()

  if (sources.length === 0) {
    return (
      <Panel>
        <EmptyState
          title="还没有模块来源"
          description="添加包含 registry.json 的软件源后，即可从模块市场安装模块。"
          action={<Button variant="primary" onClick={onAdd}>添加来源</Button>}
        />
      </Panel>
    )
  }

  const buildMenu = (source: ModuleSource): MenuItem[] => {
    const items: MenuItem[] = [
      {
        label: '同步',
        disabled: busy,
        onSelect: () => {
          void run(`已同步 ${source.name}`, async () => {
            await api.syncModuleSources(source.id)
            await onReload()
          })
        },
      },
    ]
    if (!source.builtin) {
      items.push(
        {
          label: '编辑',
          disabled: busy,
          onSelect: () => onEdit(source),
        },
        { kind: 'separator' },
        {
          label: '删除',
          danger: true,
          disabled: busy,
          onSelect: () => {
            confirm({
              title: `删除来源「${source.name}」`,
              body: '删除后该来源的索引缓存会被清除，已安装的模块不受影响。',
              action: '删除',
              danger: true,
              toastLabel: `已删除 ${source.name}`,
              run: async () => {
                await api.removeModuleSource(source.id)
                await onReload()
              },
            })
          },
        },
      )
    }
    return items
  }

  return (
    <Panel>
      <GroupedList>
        {sources.map(source => {
          const displayName = normalizeChineseParens(source.name)
          const syncText = source.lastError
            ? source.lastError
            : source.lastSyncAt
              ? `${formatFriendlyDateTime(source.lastSyncAt)} 同步`
              : '还没同步'
          return (
            <Row
              key={source.id}
              className={`mod-row ${source.enabled ? '' : 'is-disabled'}`.trim()}
              data-source-id={source.id}
            >
              <div className="mod-row-main">
                <div className="mod-row-title-line">
                  <span className="mod-row-name">{displayName}</span>
                  {source.builtin && <span className="mod-row-ver">内置</span>}
                </div>
                <div className="mod-row-desc mono" title={source.url}>
                  {middleTruncate(source.url, 52)}
                </div>
              </div>
              <div
                className={`mod-source-sync ${source.lastError ? 'is-error' : ''}`.trim()}
                title={source.lastError ?? undefined}
              >
                {syncText}
              </div>
              <div className="mod-row-actions">
                <Switch
                  checked={source.enabled}
                  disabled={busy || source.builtin}
                  label={source.enabled ? `停用 ${displayName}` : `启用 ${displayName}`}
                  onChange={next => {
                    void run(next ? `已启用 ${displayName}` : `已停用 ${displayName}`, async () => {
                      await api.saveModuleSource({
                        id: source.id,
                        name: source.name,
                        url: source.url,
                        enabled: next,
                      })
                      await onReload()
                    })
                  }}
                />
                <Menu
                  items={buildMenu(source)}
                  trigger={({ toggle, ref }) => (
                    <button
                      ref={ref}
                      type="button"
                      className="icon-btn"
                      aria-label={`${displayName} 更多操作`}
                      onClick={toggle}
                    >
                      <IconMore size={16} />
                    </button>
                  )}
                />
              </div>
            </Row>
          )
        })}
      </GroupedList>
    </Panel>
  )
}
