/** Source picker Dialog when a market module is offered by several sources. */
import { useState } from 'react'
import type { MarketModule } from '../../../shared/types.ts'
import { Button, Dialog, IconChevronDown, Menu, formatFriendlyDateTime, type MenuItem } from '../../components/index.ts'
import { normalizeChineseParens } from './moduleHelpers.tsx'

export function SourcePickerDialog({
  module,
  onClose,
  onInstall,
}: {
  module: MarketModule
  onClose: () => void
  onInstall: (sourceId: string, version: string) => Promise<void>
}) {
  const [selectedSourceId, setSelectedSourceId] = useState(
    module.installed?.sourceId && module.sources.some(s => s.sourceId === module.installed?.sourceId)
      ? module.installed.sourceId
      : module.sources[0]!.sourceId,
  )
  const activeOffer = module.sources.find(s => s.sourceId === selectedSourceId) ?? module.sources[0]!
  const [selectedVersion, setSelectedVersion] = useState(activeOffer.latestVersion)

  const chooseSource = (sourceId: string) => {
    setSelectedSourceId(sourceId)
    const next = module.sources.find(s => s.sourceId === sourceId)
    if (next) setSelectedVersion(next.latestVersion)
  }

  const versionItems: MenuItem[] = activeOffer.versions.map(v => ({
    label: `v${v.version}${v.publishedAt ? `，${formatFriendlyDateTime(v.publishedAt)}` : ''}`,
    checked: v.version === selectedVersion,
    onSelect: () => setSelectedVersion(v.version),
  }))

  const actionLabel = module.installed ? '更新' : '安装'

  return (
    <Dialog
      title={`选择来源：${module.name}`}
      description={`当前有 ${module.sources.length} 个来源提供这个模块，请选择要使用的来源。`}
      size="md"
      onClose={onClose}
      actions={(
        <>
          <Button onClick={onClose}>取消</Button>
          <Button variant="primary" onClick={() => void onInstall(activeOffer.sourceId, selectedVersion)}>
            {actionLabel} v{selectedVersion}
          </Button>
        </>
      )}
    >
      <div className="stack-16">
        <div className="mod-picker-list" role="radiogroup" aria-label="选择模块来源">
          {module.sources.map(offer => {
            const checked = offer.sourceId === activeOffer.sourceId
            const isCurrent = module.installed?.sourceId === offer.sourceId
            return (
              <label key={offer.sourceId} className={`mod-picker-item ${checked ? 'selected' : ''}`.trim()}>
                <input
                  type="radio"
                  name="module-source-picker"
                  checked={checked}
                  onChange={() => chooseSource(offer.sourceId)}
                />
                <div className="mod-picker-main">
                  <div className="mod-row-title-line">
                    <span className="mod-row-name">{normalizeChineseParens(offer.sourceName)}</span>
                    {offer.builtin && <span className="mod-row-ver">内置</span>}
                    {isCurrent && <span className="mod-row-ver">当前</span>}
                  </div>
                  <div className="mod-row-desc">
                    最新 v{offer.latestVersion}，共 {offer.versions.length} 个版本
                  </div>
                </div>
                <span className="mod-row-ver mono">v{offer.latestVersion}</span>
              </label>
            )
          })}
        </div>

        {activeOffer.versions.length > 1 && (
          <div className="mod-switch-row">
            <span className="field-label">目标版本</span>
            <Menu
              items={versionItems}
              trigger={({ toggle, ref }) => (
                <button ref={ref} type="button" className="btn" onClick={toggle}>
                  <span className="mono">v{selectedVersion}</span>
                  <IconChevronDown size={14} />
                </button>
              )}
            />
          </div>
        )}
      </div>
    </Dialog>
  )
}
