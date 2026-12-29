/** Live scan steps while running and last scan result with raw evidence behind a Disclosure. */
import { useEffect, useState } from 'react'
import type { Scan, ScanRow } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import {
  Disclosure,
  EmptyState,
  GroupedList,
  Panel,
  Row,
  SlotGlyph,
  StatusDot,
  formatDuration,
  formatFriendlyDateTime,
  formatTime,
  shortLink,
  shortenLinks,
} from '../../components/index.ts'

interface EvidenceItem {
  slot: number | null
  kind: string
  label: string
  body: string
  at: string
}

function summarizeRow(row: ScanRow): { title: string, meta: string, hasFlag: boolean } {
  const product = row.chips.find(c => c.product)?.product ?? (row.chips.length ? '型号未知' : '没有发现板子')
  const title = row.board ? `${product}（已登记为 ${row.board}）` : product
  const portParts = row.chips.map(chip => {
    const pieces: string[] = []
    if (row.chips.length > 1) pieces.push(chip.die)
    if (chip.serialPath) pieces.push(`串口 ${shortLink(chip.serialPath)}`)
    if (chip.downloadUsbPath) pieces.push(`下载口 ${chip.downloadUsbPath}`)
    if (chip.pending) pieces.push('待确认')
    return pieces.join('，')
  }).filter(Boolean)
  const meta = [...portParts, ...row.flags].join('；')
  return { title, meta, hasFlag: row.flags.length > 0 }
}

export function ScanResultSection({ scan }: { scan: Scan | null }) {
  const [evidence, setEvidence] = useState<EvidenceItem[] | null>(null)
  const [loadingEvidence, setLoadingEvidence] = useState(false)

  useEffect(() => {
    setEvidence(null)
    setLoadingEvidence(false)
  }, [scan?.id])

  if (!scan) {
    return (
      <section>
        <div className="section-label">上次扫描</div>
        <Panel>
          <EmptyState description="还没有扫描记录。" />
        </Panel>
      </section>
    )
  }

  const running = scan.status === 'running'

  const loadEvidence = async (open: boolean) => {
    if (!open || evidence !== null || loadingEvidence) return
    setLoadingEvidence(true)
    try {
      setEvidence(await api.evidence(scan.id))
    } catch {
      setEvidence([])
    } finally {
      setLoadingEvidence(false)
    }
  }

  if (running) {
    return (
      <section>
        <div className="scan-section-head">
          <div className="section-label">正在扫描槽位 {scan.scope.join('、')}</div>
          <StatusDot tone="mine" label="进行中" />
        </div>
        <Panel padded>
          {scan.steps.length === 0 ? (
            <div className="scan-muted">正在准备扫描…</div>
          ) : (
            <ol className="scan-steps" aria-live="polite">
              {scan.steps.map(step => (
                <li key={step.seq} className="scan-step-item">
                  <time className="scan-step-time">{formatTime(step.at, false)}</time>
                  <span className="scan-step-slot">{step.slot !== null ? `槽位 ${step.slot}` : '全局'}</span>
                  <span className="scan-step-text">{shortenLinks(step.summary)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </section>
    )
  }

  const duration = formatDuration(scan.startedAt, scan.finishedAt)
  const statusLabel = scan.status === 'failed' ? '失败' : scan.status === 'cancelled' ? '已取消' : null

  return (
    <section>
      <div className="scan-section-head">
        <div className="section-label">
          上次扫描：{formatFriendlyDateTime(scan.startedAt)}，用时 {duration}
        </div>
        {statusLabel && <StatusDot tone="problem" label={statusLabel} />}
      </div>

      <Panel>
        {scan.message && <div className="scan-notice">{scan.message}</div>}

        {scan.result.length > 0 ? (
          <GroupedList>
            {scan.result.map(row => {
              const info = summarizeRow(row)
              return (
                <Row key={row.slot} className="scan-result-row">
                  <SlotGlyph label={row.slot} tone={row.chips.length ? 'free' : 'empty'} />
                  <div className="scan-row-main">
                    <div className="scan-row-title">{info.title}</div>
                    {info.meta && (
                      <div className={`scan-row-meta ${info.hasFlag ? 'is-warn' : ''}`.trim()}>
                        {info.meta}
                      </div>
                    )}
                  </div>
                </Row>
              )
            })}
          </GroupedList>
        ) : (
          <EmptyState description="本次扫描没有槽位结果。" />
        )}

        <div className="scan-evidence-wrap">
          <Disclosure summary="查看原始证据" onToggle={open => void loadEvidence(open)}>
            {loadingEvidence ? (
              <div className="scan-muted">加载原始证据中…</div>
            ) : !evidence || evidence.length === 0 ? (
              <div className="scan-muted">本次扫描没有保存原始证据。</div>
            ) : (
              <div className="scan-evidence-list">
                {evidence.map((item, index) => (
                  <div key={`${item.at}-${index}`} className="scan-evidence-item">
                    <div className="scan-evidence-label">
                      {item.slot !== null ? `槽位 ${item.slot}，` : ''}{shortenLinks(item.label)}
                    </div>
                    <pre className="scan-evidence-pre">{item.body || '（空）'}</pre>
                  </div>
                ))}
              </div>
            )}
          </Disclosure>
        </div>
      </Panel>
    </section>
  )
}
