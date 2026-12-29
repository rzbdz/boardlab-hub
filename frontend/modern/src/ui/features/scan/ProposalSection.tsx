/** Pending scan proposals section: name field per new board, 忽略 / 登记, and batch actions when several. */
import { useState } from 'react'
import type { Proposal } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button, Field, GroupedList, Panel, Row, SlotGlyph, shortenLinks } from '../../components/index.ts'

const KIND_LABEL: Record<Proposal['kind'], string> = {
  'new-board': '新板',
  'replace-board': '换板',
  'serial-moved': '串口变化',
  'download-moved': '下载口变化',
  'product-changed': '型号变化',
  'slot-empty': '空槽位',
}

const defaultProposalName = (item: Proposal) => (
  item.kind === 'new-board' && typeof item.change.name === 'string' ? item.change.name : ''
)

const isNewBoard = (item: Proposal) => item.kind === 'new-board'

export function ProposalSection({ proposals }: { proposals: Proposal[] }) {
  const { busy, run } = useShell()
  const [names, setNames] = useState<Record<string, string>>({})

  if (!proposals.length) return null

  const valueOf = (item: Proposal) => (item.id in names ? names[item.id]! : defaultProposalName(item))
  const unnamedCount = proposals.filter(item => isNewBoard(item) && !valueOf(item).trim()).length
  const batchNames = Object.fromEntries(
    proposals
      .filter(isNewBoard)
      .map(item => [item.id, valueOf(item).trim()])
      .filter(([, value]) => !!value),
  )

  return (
    <section>
      <div className="scan-section-head">
        <div className="section-label">待处理建议</div>
        {proposals.length > 1 && (
          <div className="scan-batch-actions">
            <Button
              disabled={busy}
              onClick={() => void run('已全部忽略', () => api.proposals(proposals.map(i => i.id), 'reject'))}
            >
              全部忽略
            </Button>
            <Button
              variant="primary"
              disabled={busy || unnamedCount > 0}
              title={unnamedCount > 0 ? '先给新板子填好名称' : undefined}
              onClick={() => void run('已全部登记', () => api.proposals(proposals.map(i => i.id), 'apply', batchNames))}
            >
              全部登记
            </Button>
          </div>
        )}
      </div>

      <Panel>
        <GroupedList>
          {proposals.map(item => {
            const showName = isNewBoard(item)
            const currentName = valueOf(item)
            const canApply = !showName || !!currentName.trim()
            return (
              <Row key={item.id} className="scan-proposal-row" data-proposal-id={item.id}>
                <SlotGlyph label={item.slot ?? '·'} tone={item.kind === 'slot-empty' ? 'empty' : 'mine'} />
                <div className="scan-row-main">
                  <div className="scan-row-title">{shortenLinks(item.summary)}</div>
                  <div className="scan-row-meta">{KIND_LABEL[item.kind]}</div>
                </div>
                <div className="scan-proposal-controls">
                  {showName && (
                    <Field>
                      <input
                        className="input scan-name-input"
                        value={currentName}
                        onChange={event => setNames(prev => ({ ...prev, [item.id]: event.target.value }))}
                        placeholder="板名，例如 mijia-dev"
                        aria-label={`槽位 ${item.slot ?? ''} 的板名`}
                      />
                    </Field>
                  )}
                  <Button
                    disabled={busy}
                    onClick={() => void run('已忽略', () => api.proposals([item.id], 'reject'))}
                  >
                    忽略
                  </Button>
                  <Button
                    variant="primary"
                    disabled={busy || !canApply}
                    title={!canApply ? '先填写板名' : undefined}
                    onClick={() => void run(
                      '已登记',
                      () => api.proposals([item.id], 'apply', showName ? { [item.id]: currentName.trim() } : undefined),
                    )}
                  >
                    登记
                  </Button>
                </div>
              </Row>
            )
          })}
        </GroupedList>
      </Panel>
    </section>
  )
}
