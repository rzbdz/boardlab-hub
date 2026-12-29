/** Add / edit module source Dialog: name, address, token (password) and skip-TLS Switch. */
import { useState, type FormEvent } from 'react'
import type { ModuleSource } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button, Dialog, Field, Switch } from '../../components/index.ts'

export function SourceFormDialog({
  source,
  onClose,
  onSaved,
}: {
  source: ModuleSource | null
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const { busy, run } = useShell()
  const [name, setName] = useState(source?.name ?? '')
  const [url, setUrl] = useState(source?.url ?? '')
  const [token, setToken] = useState('')
  const [insecureTls, setInsecureTls] = useState(source?.insecureTls ?? false)

  const canSubmit = Boolean(name.trim() && url.trim()) && !busy

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault()
    if (!canSubmit) return
    const trimmedName = name.trim()
    await run(source ? `已保存 ${trimmedName}` : `已添加 ${trimmedName}`, async () => {
      const saved = await api.saveModuleSource({
        id: source?.id,
        name: trimmedName,
        url: url.trim(),
        token: token.trim() ? token.trim() : undefined,
        insecureTls,
      })
      try {
        await api.syncModuleSources(saved.id)
      } catch {
        // Keep the saved source even if initial sync fails; the row shows lastError.
      }
      await onSaved()
    })
  }

  return (
    <Dialog
      title={source ? '编辑来源' : '添加来源'}
      description="支持提供 registry.json 的 HTTP(S)、GitLab 或 file:// 地址。"
      size="md"
      onClose={onClose}
      actions={(
        <>
          <Button onClick={onClose}>取消</Button>
          <Button variant="primary" disabled={!canSubmit} onClick={() => void handleSubmit()}>
            {source ? '保存' : '添加来源'}
          </Button>
        </>
      )}
    >
      <form className="stack-16" onSubmit={event => void handleSubmit(event)}>
        <Field label="名称" htmlFor="source-name">
          <input
            id="source-name"
            className="input"
            value={name}
            onChange={event => setName(event.target.value)}
            placeholder="例如：团队内部源"
            required
          />
        </Field>

        <Field label="地址" htmlFor="source-url">
          <input
            id="source-url"
            className="input mono"
            value={url}
            onChange={event => setUrl(event.target.value)}
            placeholder="https://example.com/registry.json"
            required
          />
        </Field>

        <Field label="访问令牌" htmlFor="source-token" hint="私有仓库可填写只读令牌，可留空。">
          <input
            id="source-token"
            className="input"
            type="password"
            autoComplete="off"
            value={token}
            onChange={event => setToken(event.target.value)}
            placeholder={source?.hasToken ? '已保存' : '可选'}
          />
        </Field>

        <div className="mod-switch-row">
          <div className="mod-switch-text">
            <span className="field-label">跳过 TLS 校验</span>
            <span className="mod-warn-hint">
              仅在自签名证书的内网环境开启，跳过校验会降低连接安全性。
            </span>
          </div>
          <Switch
            checked={insecureTls}
            label="跳过 TLS 校验"
            onChange={setInsecureTls}
          />
        </div>
      </form>
    </Dialog>
  )
}
