/** Platform settings page: BoardLab version & update channel + module source scheduled auto-sync. */
import { useEffect, useState, type FormEvent } from 'react'
import type { BoardlabUpdateInfo, UpdateChannel, UpgradeResult } from '../../../shared/types.ts'
import { api, workbenchRoot } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { checkBoardlabUpdate, formatSourceVersion, parseSyncInterval, syncModuleSources } from './settingsState.ts'
import {
  Button,
  Field,
  IconRefresh,
  KvList,
  Panel,
  Segmented,
  Switch,
  formatFriendlyDateTime,
  type KvItem,
  type SegmentedOption,
} from '../../components/index.ts'

const CHANNEL_OPTIONS: Array<SegmentedOption<UpdateChannel>> = [
  { key: 'stable', label: '稳定版 (Tag)' },
  { key: 'preview', label: '预览版 (main)' },
]

function formatCurrentVersion(info: BoardlabUpdateInfo): string {
  const tag = info.runningTag ?? info.currentTag
  const commit = info.runningCommit ?? info.currentCommit
  const version = info.runningVersion || info.currentVersion
  if (tag) return commit ? `${tag} (${commit})` : tag
  const v = version.startsWith('v') ? version : `v${version}`
  return commit ? `${v} (${commit})` : v
}

function formatRemoteStatus(info: BoardlabUpdateInfo): { text: string, problem?: boolean } {
  switch (info.status) {
    case 'undeployed': {
      const src = info.sourceCommit ?? info.latestCommit ?? info.latestVersion ?? '最新提交'
      return { text: `源码已是最新（${src}），但还没有部署${info.ignored ? '（已忽略）' : ''}` }
    }
    case 'update-available': {
      const target = info.latestVersion ?? '新版本'
      const detail = info.channel === 'preview'
        ? `${target}${info.behindCount ? `（落后 ${info.behindCount} 个提交）` : ''}${info.latestSummary ? ` · ${info.latestSummary}` : ''}`
        : target
      return { text: `发现新版本 ${detail}${info.ignored ? '（已忽略）' : ''}` }
    }
    case 'no-tags':
      return { text: '暂无正式发布 Tag（发布首个 vX.Y.Z tag 后生效，或切换到「预览版 (main)」）' }
    case 'up-to-date':
      return { text: `已是最新${info.latestVersion ? ` (${info.latestVersion})` : ''}` }
    case 'ahead':
      return { text: `当前提交领先于最新稳定版${info.latestVersion ? ` (${info.latestVersion})` : ''}` }
    case 'error':
      return { text: info.error || '检查更新失败', problem: true }
    default:
      return { text: '尚未检查' }
  }
}

export function SettingsPage() {
  const { state, refreshKey, busy, run, confirm } = useShell()
  const [frontends, setFrontends] = useState<Awaited<ReturnType<typeof api.frontends>>['frontends']>([])
  const [frontendError, setFrontendError] = useState(false)
  useEffect(() => {
    let active = true
    void api.frontends().then(result => {
      if (active) { setFrontends(result.frontends); setFrontendError(false) }
    }, () => { if (active) setFrontendError(true) })
    return () => { active = false }
  }, [refreshKey])
  const syncCfg = state.moduleSync
  const boardlab = state.updates.boardlab

  const [enabled, setEnabled] = useState(syncCfg.enabled)
  const [minutesText, setMinutesText] = useState(String(syncCfg.intervalMinutes))
  const [pending, setPending] = useState<'check' | 'channel' | 'sync' | 'save' | null>(null)

  useEffect(() => {
    setEnabled(syncCfg.enabled)
    setMinutesText(String(syncCfg.intervalMinutes))
  }, [syncCfg.enabled, syncCfg.intervalMinutes])

  const parsedMinutes = parseSyncInterval(minutesText)
  const invalidInterval = enabled && parsedMinutes === null
  const dirty = enabled !== syncCfg.enabled || (enabled && parsedMinutes !== syncCfg.intervalMinutes)
  const actionPending = busy || pending !== null
  const updateBusy = actionPending || boardlab.upgrading
  const canSave = dirty && !actionPending && !invalidInterval

  const isUndeployed = boardlab.status === 'undeployed'
  const actionWord = isUndeployed ? '部署' : '立即升级'
  const lockedBoards = state.boards.filter(b => b.lease !== null)
  const scanRunning = state.scan?.status === 'running'
  const upgradeBlockedReason = lockedBoards.length > 0
    ? `当前有 ${lockedBoards.length} 块板子持锁中（${lockedBoards.map(b => b.name).join('、')}），全部放锁后才可${actionWord}`
    : scanRunning
      ? `当前正在执行扫描，请等待扫描结束后再${actionWord}`
      : null

  const remoteStatus = formatRemoteStatus(boardlab)
  const sourceVersion = formatSourceVersion(boardlab)
  const versionItems: KvItem[] = [
    { label: '当前运行', value: formatCurrentVersion(boardlab), mono: true },
    ...(sourceVersion ? [{ label: '本地源码', value: sourceVersion, mono: true }] : []),
    { label: '通道状态', value: remoteStatus.text, problem: remoteStatus.problem },
    {
      label: '最近检查',
      value: boardlab.checkedAt ? formatFriendlyDateTime(boardlab.checkedAt) : '尚未检查',
    },
  ]

  const runAction = async (
    action: NonNullable<typeof pending>, label: Parameters<typeof run>[0], task: Parameters<typeof run>[1],
  ) => {
    setPending(action)
    try {
      await run(label, task)
    } finally {
      setPending(null)
    }
  }

  const handleChannelChange = (next: UpdateChannel) => {
    if (next === boardlab.channel || updateBusy) return
    void runAction(
      'channel',
      next === 'preview' ? '已切换到预览版 (main) 通道' : '已切换到稳定版 (Tag) 通道',
      () => api.setUpdateChannel(next),
    )
  }

  const handleUpgrade = () => {
    if (updateBusy || upgradeBlockedReason || !boardlab.updateAvailable) return
    if (isUndeployed) {
      const src = boardlab.sourceCommit ?? boardlab.latestCommit ?? boardlab.latestVersion ?? '当前源码'
      confirm({
        title: '部署 BoardLab',
        body: `将重新构建当前源码（${src}）并重启 boardd。部署期间服务会短暂不可用。`,
        action: '部署',
        toastLabel: res => (res as UpgradeResult | undefined)?.message || `已部署 ${src}`,
        run: () => api.upgradeBoardlab(boardlab.channel),
      })
      return
    }
    const targetText = boardlab.channel === 'preview'
      ? `最新 main 提交 ${boardlab.latestVersion ?? ''}`.trim()
      : (boardlab.latestVersion ?? '最新稳定版')
    confirm({
      title: `立即升级 BoardLab`,
      body: `将升级到 ${targetText} 并重新构建服务。升级期间服务会短暂不可用。`,
      action: '立即升级',
      toastLabel: res => (res as UpgradeResult | undefined)?.message || `已升级到 ${targetText}`,
      run: () => api.upgradeBoardlab(boardlab.channel),
    })
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!canSave) return
    const toastMsg = enabled ? `已保存：每 ${parsedMinutes} 分钟自动同步` : '已关闭定时同步'
    void runAction('save', toastMsg, async () => {
      await api.configureModuleSync({
        enabled,
        ...(enabled && parsedMinutes !== null ? { intervalMinutes: parsedMinutes } : {}),
      })
    })
  }

  const handleReset = () => {
    setEnabled(syncCfg.enabled)
    setMinutesText(String(syncCfg.intervalMinutes))
  }

  const statusItems: KvItem[] = [
    {
      label: '当前策略',
      value: syncCfg.enabled ? `每 ${syncCfg.intervalMinutes} 分钟自动同步` : '已关闭',
    },
    {
      label: '最近自动同步',
      value: syncCfg.lastAutoSyncAt
        ? `${formatFriendlyDateTime(syncCfg.lastAutoSyncAt)}${syncCfg.lastAutoSyncMessage ? ` · ${syncCfg.lastAutoSyncMessage}` : ''}`
        : '尚未触发',
      problem: syncCfg.lastAutoSyncOk === false,
    },
  ]

  return (
    <div className="settings-page stack-20">
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">设置</h1>
          <span className="page-sub">版本更新与同步策略</span>
        </div>
      </div>

      <Panel padded>
        <div className="stack-16">
          <div className="settings-card-title-wrap">
            <h2 className="settings-card-title">工作台外观</h2>
            <p className="settings-card-sub">选择已启用的前端。切换后会打开所选工作台。</p>
          </div>
          <div className="stack-16">
            {frontendError && <p role="alert">无法读取前端列表。</p>}
            {frontends.map(frontend => (
              <a key={frontend.id} href={`${workbenchRoot()}?frontend=${encodeURIComponent(frontend.id)}`}>{frontend.name}</a>
            ))}
          </div>
        </div>
      </Panel>

      <Panel padded>
        <div className="stack-20">
          <div className="settings-card-head">
            <div className="settings-card-title-wrap">
              <h2 className="settings-card-title">BoardLab 版本与更新</h2>
              <p className="settings-card-sub">
                {boardlab.channel === 'preview'
                  ? '跟踪 main 分支，有新提交即提醒。'
                  : '跟踪正式发布 Tag（vX.Y.Z），有新版本即提醒。'}
              </p>
            </div>
            <fieldset className="settings-channel" disabled={updateBusy}>
              <Segmented
                label="更新通道"
                options={CHANNEL_OPTIONS}
                value={boardlab.channel}
                onChange={handleChannelChange}
              />
            </fieldset>
          </div>

          <KvList items={versionItems} />

          {boardlab.updateAvailable && upgradeBlockedReason && (
            <div className="settings-warn">{upgradeBlockedReason}</div>
          )}

          <div className="settings-actions">
            {boardlab.updateAvailable && (
              <>
                <Button
                  variant="primary"
                  disabled={updateBusy || Boolean(upgradeBlockedReason)}
                  title={upgradeBlockedReason ?? undefined}
                  onClick={handleUpgrade}
                >
                  {boardlab.upgrading ? (isUndeployed ? '部署中…' : '升级中…') : actionWord}
                </Button>
                {boardlab.ignored ? (
                  <Button
                    disabled={updateBusy}
                    onClick={() => void run('已恢复 BoardLab 更新提醒', () => api.ignoreUpdates({ scope: 'clear', id: 'boardlab' }))}
                  >
                    恢复提醒
                  </Button>
                ) : (
                  <Button
                    disabled={updateBusy}
                    onClick={() => void run('已忽略此次 BoardLab 更新', () => api.ignoreUpdates({ scope: 'boardlab' }))}
                  >
                    忽略此次更新
                  </Button>
                )}
              </>
            )}

            {boardlab.status === 'no-tags' && boardlab.channel === 'stable' && (
              <Button
                variant="primary"
                disabled={updateBusy}
                onClick={() => handleChannelChange('preview')}
              >
                切换到预览版 (main)
              </Button>
            )}

            <Button
              disabled={updateBusy}
              onClick={() => void runAction('check', result => String(result), checkBoardlabUpdate)}
            >
              <IconRefresh size={14} />
              {pending === 'check' || pending === 'channel' ? '检查更新中…' : '检查更新'}
            </Button>
          </div>
        </div>
      </Panel>

      <Panel padded>
        <form className="stack-20" onSubmit={handleSubmit}>
          <div className="settings-card-head">
            <div className="settings-card-title-wrap">
              <h2 className="settings-card-title">模块源定时同步</h2>
              <p className="settings-card-sub">后台按设定间隔自动同步所有已启用的模块源并检查更新。</p>
            </div>
            <Switch
              checked={enabled}
              disabled={actionPending}
              label="启用模块源定时同步"
              onChange={setEnabled}
            />
          </div>

          <Field
            label="同步间隔"
            htmlFor="settings-sync-minutes"
          >
            <div className="settings-minutes-row">
              <input
                id="settings-sync-minutes"
                className="input mono settings-minutes-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                disabled={actionPending || !enabled}
                aria-invalid={invalidInterval || undefined}
                aria-describedby="settings-sync-minutes-hint"
                value={minutesText}
                placeholder="10"
                onChange={event => setMinutesText(event.target.value)}
              />
              <span className="settings-minutes-unit">分钟</span>
            </div>
            <span id="settings-sync-minutes-hint" className={invalidInterval ? 'settings-error' : 'settings-hint'}>
              请输入 1 到 43200 之间的整数分钟。
            </span>
          </Field>

          <KvList items={statusItems} />

          <div className="settings-actions">
            <Button type="submit" variant="primary" disabled={!canSave}>
              {pending === 'save' ? '保存中…' : '保存'}
            </Button>
            {dirty && (
              <Button disabled={actionPending} onClick={handleReset}>
                取消
              </Button>
            )}
            <Button
              disabled={actionPending}
              onClick={() => void runAction('sync', result => String(result), syncModuleSources)}
            >
              <IconRefresh size={14} />
              {pending === 'sync' ? '同步中…' : '立即同步'}
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  )
}
