/** Preview-only Debug control panel: interactively trigger BoardLab updates, module releases, and lock states. */
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button, KvList, Panel, type KvItem } from '../../components/index.ts'

export function DebugPage() {
  const { state, modules, busy, run, navigate } = useShell()
  const b = state.updates.boardlab
  const lockedBoards = state.boards.filter(item => item.lease !== null)

  const summaryItems: KvItem[] = [
    { label: 'BoardLab 通道', value: b.channel === 'preview' ? '预览版 (main)' : '稳定版 (Tag)' },
    { label: '当前版本', value: b.currentTag ? `${b.currentTag} (${b.currentCommit ?? '—'})` : `v${b.currentVersion} (${b.currentCommit ?? '—'})`, mono: true },
    { label: '远端状态', value: `${b.status}${b.latestVersion ? ` · ${b.latestVersion}` : ''}${b.ignored ? '（已忽略）' : ''}`, mono: true },
    { label: '待更新模块', value: `${state.updates.pendingModuleCount} 个未忽略 / 共 ${state.updates.modules.length} 个有新版` },
    { label: '当前持锁板子', value: lockedBoards.length ? `${lockedBoards.length} 块（${lockedBoards.map(x => x.name).join('、')}）` : '0 块（可立即升级）' },
  ]

  return (
    <div className="settings-page stack-20">
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">Debug（仅预览模式）</h1>
          <span className="page-sub">模拟版本发布、模块更新与持锁状态</span>
        </div>
      </div>

      <Panel padded>
        <div className="stack-16">
          <div className="settings-card-head">
            <div className="settings-card-title-wrap">
              <h2 className="settings-card-title">当前模拟状态</h2>
            </div>
            <div className="settings-actions">
              <Button disabled={busy} onClick={() => navigate('settings')}>去设置页</Button>
              <Button disabled={busy} onClick={() => navigate('modules')}>去模块页</Button>
            </div>
          </div>
          <KvList items={summaryItems} />
        </div>
      </Panel>

      <Panel padded>
        <div className="stack-16">
          <div className="settings-card-title-wrap">
            <h2 className="settings-card-title">1. BoardLab 本体版本模拟</h2>
            <p className="settings-card-sub">点击后立即触发更新检测，可在左侧「设置」角标和设置页验证。</p>
          </div>
          <div className="settings-actions">
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => void run('已模拟发布新的稳定版 Tag', () => api.previewDebugAction('boardlab-release-tag'))}
            >
              发布新稳定版 Tag
            </Button>
            <Button
              disabled={busy}
              onClick={() => void run('已清空远端 Tag（模拟暂无 Tag 状态）', () => api.previewDebugAction('boardlab-clear-tags'))}
            >
              清空全部 Tag（无 Tag 状态）
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => void run('已向 main 推送新的预览提交', () => api.previewDebugAction('boardlab-push-commit'))}
            >
              推送 main 新提交 (Preview)
            </Button>
          </div>
        </div>
      </Panel>

      <Panel padded>
        <div className="stack-16">
          <div className="settings-card-title-wrap">
            <h2 className="settings-card-title">2. 模块市场新版本模拟</h2>
            <p className="settings-card-sub">生成真实新版本包写入预览源并立刻同步，验证左侧角标、单个忽略与「忽略本次所有更新」。</p>
          </div>
          <div className="settings-actions">
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => void run('已为全部已装模块发布新版本', () => api.previewDebugAction('module-bump', { all: true }))}
            >
              全部已装模块发新版
            </Button>
            {modules.map(mod => (
              <Button
                key={mod.manifest.id}
                disabled={busy}
                onClick={() => void run(`已为 ${mod.manifest.name} 发布新版本`, () => api.previewDebugAction('module-bump', { id: mod.manifest.id }))}
              >
                {mod.manifest.name} 发新版
              </Button>
            ))}
          </div>
        </div>
      </Panel>

      <Panel padded>
        <div className="stack-16">
          <div className="settings-card-title-wrap">
            <h2 className="settings-card-title">3. 持锁校验与重置</h2>
            <p className="settings-card-sub">测试有板子持锁时「立即升级」按钮被禁用，全部放锁后立刻可升级。</p>
          </div>
          <div className="settings-actions">
            <Button
              disabled={busy}
              onClick={() => void run('已加锁 1 块测试板子', () => api.previewDebugAction('locks-lock-one'))}
            >
              加锁 1 块板子
            </Button>
            <Button
              disabled={busy || lockedBoards.length === 0}
              onClick={() => void run('已释放全部板子锁', () => api.previewDebugAction('locks-unlock-all'))}
            >
              释放全部板子锁
            </Button>
            <Button
              disabled={busy}
              onClick={() => void run('已清除全部忽略记录', () => api.ignoreUpdates({ scope: 'clear' }))}
            >
              清除全部忽略记录
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => void run('已重置模拟状态', () => api.previewDebugAction('reset'))}
            >
              重置全部模拟状态
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  )
}
