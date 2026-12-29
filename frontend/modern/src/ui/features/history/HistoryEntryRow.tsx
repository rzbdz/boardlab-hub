/** Single expandable history entry row: time gutter, avatar, 2-line summary, duration, steps and tech disclosure. */
import { Avatar, Disclosure, IconChevronDown, IconChevronRight, IconModules, IconRadar, KvList } from '../../components/index.ts'
import type { HistoryEntry } from './historyModel.ts'

function EntryAvatar({ entry }: { entry: HistoryEntry }) {
  if (entry.avatarKind === 'scan') {
    return (
      <span className="hist-avatar-icon" aria-hidden="true">
        <IconRadar size={15} />
      </span>
    )
  }
  if (entry.avatarKind === 'system') {
    return (
      <span className="hist-avatar-icon" aria-hidden="true">
        <IconModules size={15} />
      </span>
    )
  }
  return <Avatar name={entry.avatarName} size="md" agent={entry.avatarKind === 'agent'} />
}

export function HistoryEntryRow({
  entry,
  expanded,
  onToggle,
}: {
  entry: HistoryEntry
  expanded: boolean
  onToggle: () => void
}) {
  const hasSub = !!(entry.summary || entry.errorSummary)

  return (
    <div className="hist-row" data-entry-id={entry.id}>
      <button
        type="button"
        className="hist-head"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <time className="hist-gutter">{entry.clock}</time>
        <EntryAvatar entry={entry} />
        <div className="hist-main">
          <div className="hist-title">{entry.title}</div>
          {hasSub && (
            <div className="hist-sub">
              {entry.summary}
              {entry.errorSummary && (
                <span className="hist-err">
                  {entry.summary ? `，${entry.errorSummary}` : entry.errorSummary}
                </span>
              )}
            </div>
          )}
        </div>
        <div className={`hist-right ${entry.active ? 'is-active' : ''}`.trim()}>
          {entry.rightLabel && <span>{entry.rightLabel}</span>}
          {expanded ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
        </div>
      </button>

      {expanded && (
        <div className="hist-detail">
          {entry.steps.length > 0 && (
            <div className="hist-steps">
              {entry.steps.map(step => (
                <div key={step.key} className={`hist-step ${step.fail ? 'is-fail' : ''}`.trim()}>
                  <time className="hist-step-time">{step.time}</time>
                  <span className="hist-step-action">{step.action}</span>
                  {(step.detail || step.error) && (
                    <span className="hist-step-detail">
                      {step.detail}
                      {step.error && (
                        <span className="hist-err">
                          {step.detail ? `：${step.error}` : step.error}
                        </span>
                      )}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
          <Disclosure summary="技术详情">
            <KvList items={entry.techDetails} />
          </Disclosure>
        </div>
      )}
    </div>
  )
}
