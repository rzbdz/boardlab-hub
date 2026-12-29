/** Right inset Sheet for a module: settings, actions, files, custom slots, updates, details and uninstall. */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { MarketModuleSourceOffer, ModuleInfo } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button, Disclosure, Field, KvList, Sheet, Switch, type KvItem } from '../../components/index.ts'
import { ModuleFilesSection } from './ModuleFilesSection.tsx'
import {
  formatActionResult,
  isCustomSlotsModule,
  isHaModule,
  sourceOriginLabel,
} from './moduleHelpers.tsx'
import { ScriptSlotsSection } from './ScriptSlotsSection.tsx'

export function ModuleSheet({
  module,
  updateOffer,
  updateIgnored = false,
  onClose,
  onReload,
}: {
  module: ModuleInfo
  updateOffer: MarketModuleSourceOffer | null
  updateIgnored?: boolean
  onClose: () => void
  onReload: () => Promise<void>
}) {
  const { state, busy, run, toast, confirm } = useShell()
  const m = module.manifest
  const fields = useMemo(() => m.ui?.fields ?? [], [m.ui?.fields])
  const fieldsRef = useRef(fields)
  fieldsRef.current = fields
  const fieldsKey = useMemo(
    () => fields.map(f => `${f.key}:${f.type}:${String(f.default ?? '')}`).join('|'),
    [fields],
  )
  const primaryFields = useMemo(() => fields.filter(f => !f.optional), [fields])
  const optionalFields = useMemo(() => fields.filter(f => f.optional), [fields])
  const actions = module.actions ?? m.ui?.actions ?? []
  const files = module.files ?? []
  const editMode = Boolean(m.ui?.editMode && fields.length > 0)
  const customSlots = isCustomSlotsModule(m.id)

  const [config, setConfig] = useState<Record<string, unknown>>({})
  const [savedConfig, setSavedConfig] = useState<Record<string, unknown>>({})
  const [savedPasswords, setSavedPasswords] = useState<Record<string, boolean>>({})
  const [editing, setEditing] = useState(!editMode)
  const [loading, setLoading] = useState(fields.length > 0 && !customSlots)
  const [actionResult, setActionResult] = useState<{ label: string, text: string, pre: boolean } | null>(null)

  // Reset transient sheet state only when switching to another module or editMode changes.
  // Do NOT depend on `fields` array identity, which changes on every SSE/refresh poll and would wipe actionResult & unsaved edits.
  useEffect(() => {
    setActionResult(null)
    setEditing(!editMode)
  }, [m.id, editMode])

  useEffect(() => {
    let mounted = true
    const currentFields = fieldsRef.current
    if (currentFields.length === 0) {
      setLoading(false)
      return () => { mounted = false }
    }
    setLoading(true)
    api.moduleConfig(m.id)
      .then(res => {
        if (!mounted) return
        const next: Record<string, unknown> = { ...res.config }
        const pwdFlags: Record<string, boolean> = {}
        for (const f of currentFields) {
          if (f.type === 'password') {
            const hasVal = Boolean(res.config[f.key]) || (isHaModule(m.id) && f.key === 'token' && state.ha.hasToken)
            pwdFlags[f.key] = hasVal
            next[f.key] = ''
          } else if ((next[f.key] === undefined || next[f.key] === null || next[f.key] === '') && f.default !== undefined) {
            next[f.key] = f.default
          }
        }
        setConfig(next)
        setSavedConfig(next)
        setSavedPasswords(pwdFlags)
      })
      .catch(error => {
        if (mounted) toast((error as Error).message, true)
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [m.id, fieldsKey, state.ha.hasToken, toast])

  const handleSave = async (event: FormEvent) => {
    event.preventDefault()
    const patch: Record<string, unknown> = {}
    for (const f of fields) {
      if (f.type === 'password') {
        const val = String(config[f.key] ?? '')
        if (val !== '') patch[f.key] = val
      } else {
        patch[f.key] = config[f.key]
      }
    }
    await run('已保存', async () => {
      const res = await api.saveModuleConfig(m.id, patch)
      const next: Record<string, unknown> = { ...res.config }
      const nextPwdFlags: Record<string, boolean> = { ...savedPasswords }
      for (const f of fields) {
        if (f.type === 'password') {
          if (patch[f.key]) nextPwdFlags[f.key] = true
          next[f.key] = ''
        } else if ((next[f.key] === undefined || next[f.key] === null || next[f.key] === '') && f.default !== undefined) {
          next[f.key] = f.default
        }
      }
      setConfig(next)
      setSavedConfig(next)
      setSavedPasswords(nextPwdFlags)
      if (editMode) setEditing(false)
    })
  }

  const handleRestoreFieldDefaults = () => {
    const next: Record<string, unknown> = { ...config }
    for (const f of fields) {
      if (f.default !== undefined) next[f.key] = f.default
    }
    setConfig(next)
  }

  const handleAction = async (actionId: string, label: string) => {
    setActionResult(null)
    await run(`${label}已完成`, async () => {
      const res = await api.runModuleAction(m.id, actionId)
      const formatted = formatActionResult(res)
      setActionResult({ label, ...formatted })
    })
  }

  const statusText = !module.enabled
    ? '已停用'
    : module.status === 'error'
      ? '运行异常'
      : module.running
        ? '已启用'
        : '启动中'

  const detailItems: KvItem[] = [
    { label: '模块 ID', value: m.id, mono: true },
    { label: '版本', value: `v${module.installedVersion ?? m.version}`, mono: true },
    { label: '契约', value: m.contracts.length > 0 ? m.contracts.join('、') : '—', mono: true },
    { label: '进程 ID', value: module.pid ? String(module.pid) : '—', mono: true },
    { label: '目录', value: module.dir, mono: true },
    { label: '来源', value: sourceOriginLabel(module) },
  ]

  return (
    <Sheet title={m.name} subtitle={statusText} onClose={onClose}>
      <div className="stack-20">
        {m.description && <p className="field-hint">{m.description}</p>}
        {module.error && <p className="mod-inline-error">{module.error}</p>}

        {customSlots ? (
          <ScriptSlotsSection enabled={module.enabled} />
        ) : (fields.length > 0 || actions.length > 0) ? (
          <div className="mod-sheet-section">
            <div className="mod-sheet-section-head">
              <span className="mod-sheet-section-title">{m.ui?.title || '设置'}</span>
              {editMode && !editing && (
                <Button onClick={() => setEditing(true)}>编辑</Button>
              )}
            </div>
            {m.ui?.description && <p className="field-hint">{m.ui.description}</p>}

            {loading ? (
              <p className="field-hint">加载配置中…</p>
            ) : (
              <form className="stack-16" onSubmit={event => void handleSave(event)}>
                {(() => {
                  const renderField = (f: (typeof fields)[number]) => {
                    const fieldId = `mod-field-${m.id}-${f.key}`
                    const disabled = editMode && !editing
                    if (f.type === 'boolean') {
                      return (
                        <div key={f.key} className="mod-switch-row">
                          <div className="mod-switch-text">
                            <span className="field-label">{f.label}</span>
                            {f.description && <span className="field-hint">{f.description}</span>}
                          </div>
                          <Switch
                            checked={Boolean(config[f.key])}
                            disabled={disabled}
                            label={f.label}
                            onChange={next => setConfig({ ...config, [f.key]: next })}
                          />
                        </div>
                      )
                    }
                    if (f.type === 'password') {
                      return (
                        <Field key={f.key} label={f.label} hint={f.description} htmlFor={fieldId}>
                          <input
                            id={fieldId}
                            className="input"
                            type="password"
                            autoComplete="off"
                            disabled={disabled}
                            value={String(config[f.key] ?? '')}
                            placeholder={savedPasswords[f.key] ? '已保存' : (f.placeholder || '')}
                            onChange={event => setConfig({ ...config, [f.key]: event.target.value })}
                          />
                        </Field>
                      )
                    }
                    if (f.type === 'text') {
                      return (
                        <Field key={f.key} label={f.label} hint={f.description} htmlFor={fieldId}>
                          <textarea
                            id={fieldId}
                            className="textarea"
                            rows={4}
                            disabled={disabled}
                            value={String(config[f.key] ?? '')}
                            placeholder={f.placeholder}
                            onChange={event => setConfig({ ...config, [f.key]: event.target.value })}
                          />
                        </Field>
                      )
                    }
                    return (
                      <Field key={f.key} label={f.label} hint={f.description} htmlFor={fieldId}>
                        <input
                          id={fieldId}
                          className={`input ${f.type === 'number' ? 'mono' : ''}`.trim()}
                          type={f.type === 'number' ? 'number' : 'text'}
                          disabled={disabled}
                          required={f.required}
                          value={String(config[f.key] ?? '')}
                          placeholder={f.placeholder}
                          onChange={event => setConfig({
                            ...config,
                            [f.key]: f.type === 'number' ? Number(event.target.value) : event.target.value,
                          })}
                        />
                      </Field>
                    )
                  }
                  return (
                    <>
                      {primaryFields.map(renderField)}
                      {optionalFields.length > 0 && (
                        <Disclosure summary="可选设置" count={optionalFields.length}>
                          <div className="stack-16">
                            {optionalFields.map(renderField)}
                          </div>
                        </Disclosure>
                      )}
                    </>
                  )
                })()}

                <div className="sheet-actions">
                  {fields.length > 0 && (!editMode || editing) && (
                    <Button type="submit" variant="primary" disabled={busy}>保存</Button>
                  )}
                  {editMode && editing && (
                    <>
                      <Button onClick={handleRestoreFieldDefaults}>恢复默认参数</Button>
                      <Button onClick={() => { setConfig(savedConfig); setEditing(false) }}>取消</Button>
                    </>
                  )}
                  {actions.map(action => (
                    <Button
                      key={action.id}
                      variant={action.danger ? 'danger' : 'secondary'}
                      disabled={busy}
                      onClick={() => void handleAction(action.id, action.label)}
                    >
                      {action.label}
                    </Button>
                  ))}
                </div>
              </form>
            )}

            {actionResult && (
              <div className="mod-action-result">
                <div className="mod-action-result-label">{actionResult.label}结果</div>
                {actionResult.pre
                  ? <pre className="mod-action-pre">{actionResult.text}</pre>
                  : <p className="mod-action-text">{actionResult.text}</p>}
              </div>
            )}
          </div>
        ) : null}

        <ModuleFilesSection moduleId={m.id} files={files} onReload={onReload} />

        <div className="mod-sheet-section">
          {updateOffer && updateIgnored && (
            <p className="field-hint">已忽略 v{updateOffer.latestVersion} 更新，有更高版本时将自动重新提醒。</p>
          )}
          <div className="sheet-actions">
            {updateOffer && (
              <>
                <Button
                  variant={updateIgnored ? 'secondary' : 'primary'}
                  disabled={busy}
                  onClick={() => void run(`已更新 ${m.name}`, async () => {
                    await api.installModule({
                      id: m.id,
                      sourceId: updateOffer.sourceId,
                      version: updateOffer.latestVersion,
                    })
                    await onReload()
                  })}
                >
                  {updateIgnored ? `仍要更新到 v${updateOffer.latestVersion}` : `更新到 v${updateOffer.latestVersion}`}
                </Button>
                {updateIgnored ? (
                  <Button
                    disabled={busy}
                    onClick={() => void run('已恢复更新提醒', async () => {
                      await api.ignoreUpdates({ scope: 'clear', id: m.id })
                      await onReload()
                    })}
                  >
                    恢复提醒
                  </Button>
                ) : (
                  <Button
                    disabled={busy}
                    onClick={() => void run(`已忽略 ${m.name} v${updateOffer.latestVersion} 更新`, async () => {
                      await api.ignoreUpdates({ scope: 'module', id: m.id, version: updateOffer.latestVersion })
                      await onReload()
                    })}
                  >
                    忽略此次更新
                  </Button>
                )}
              </>
            )}
            <Button
              disabled={busy}
              onClick={() => void run(`已重新加载 ${m.name}`, async () => {
                await api.reloadModule(m.id)
                await onReload()
              })}
            >
              重新加载
            </Button>
          </div>
        </div>

        <Disclosure summary="详细信息">
          <KvList items={detailItems} />
        </Disclosure>

        <div className="mod-danger-zone">
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => confirm({
              title: `卸载 ${m.name}`,
              body: module.installKind === 'local-link'
                ? '将解除本地链接并停止模块，不会删除你的本地源码目录。'
                : '将删除该模块并停止运行，模块提供的槽位与板子也会随之隐藏。',
              action: '卸载',
              danger: true,
              toastLabel: `已卸载 ${m.name}`,
              run: async () => {
                await api.uninstallModule(m.id)
                onClose()
                await onReload()
              },
            })}
          >
            卸载
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
