/** Local module install Dialog: path Field, 链接 / 复制 Segmented, inspect preview, inline errors and install. */
import { useState, type FormEvent } from 'react'
import type { LocalModulePreview } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button, Dialog, Field, KvList, Segmented, type KvItem } from '../../components/index.ts'

export function LocalInstallDialog({
  onClose,
  onInstalled,
}: {
  onClose: () => void
  onInstalled: () => Promise<void>
}) {
  const { busy, run } = useShell()
  const [mode, setMode] = useState<'link' | 'copy'>('link')
  const [path, setPath] = useState('')
  const [preview, setPreview] = useState<LocalModulePreview | null>(null)
  const [checking, setChecking] = useState(false)
  const [errorText, setErrorText] = useState<string | null>(null)

  const handleInspect = async () => {
    const trimmed = path.trim()
    if (!trimmed) {
      setErrorText('请先填写本机模块路径。')
      return
    }
    setChecking(true)
    setErrorText(null)
    setPreview(null)
    try {
      setPreview(await api.inspectLocalModule(trimmed))
    } catch (error) {
      setErrorText((error as Error).message || '无法读取该路径下的模块清单，请确认目录和 manifest.json 是否存在。')
    } finally {
      setChecking(false)
    }
  }

  const handleInstall = async (event?: FormEvent) => {
    event?.preventDefault()
    const trimmed = path.trim()
    if (!trimmed) {
      setErrorText('请先填写本机模块路径。')
      return
    }
    setErrorText(null)
    const modName = preview?.manifest.name ?? '本地模块'
    const ok = await run(`已安装 ${modName}`, async () => {
      try {
        await api.installModule({ localPath: trimmed, mode })
        await onInstalled()
      } catch (error) {
        setErrorText((error as Error).message || '安装失败，请检查路径权限或模块清单。')
        throw error
      }
    })
    if (ok) setErrorText(null)
  }

  const previewItems: KvItem[] = preview
    ? [
      { label: '名称', value: preview.manifest.name },
      { label: '版本', value: `v${preview.manifest.version}`, mono: true },
      { label: '说明', value: preview.manifest.description || '暂无说明' },
      {
        label: '提供能力',
        value: preview.manifest.contracts.length > 0
          ? preview.manifest.contracts.join('、')
          : preview.manifest.category,
        mono: preview.manifest.contracts.length > 0,
      },
      ...(preview.alreadyInstalled
        ? [{ label: '提示', value: '已安装同名模块，继续安装将覆盖当前版本。', problem: true }]
        : []),
    ]
    : []

  return (
    <Dialog
      title="本地安装"
      description="从本机目录或压缩包安装模块，可先检查清单再安装。"
      size="md"
      onClose={onClose}
      actions={(
        <>
          <Button onClick={onClose}>取消</Button>
          <Button variant="primary" disabled={!path.trim() || busy || checking} onClick={() => void handleInstall()}>
            安装
          </Button>
        </>
      )}
    >
      <form className="stack-16" onSubmit={event => void handleInstall(event)}>
        <Field
          label="安装方式"
          hint={mode === 'link'
            ? '以软链接指向本地目录，修改代码后重新加载即可生效。'
            : '将本地目录或 .tgz 压缩包复制到 boardd 目录中独立运行。'}
        >
          <Segmented
            label="本地安装方式"
            value={mode}
            onChange={next => {
              setMode(next)
              setErrorText(null)
            }}
            options={[
              { key: 'link', label: '链接' },
              { key: 'copy', label: '复制' },
            ]}
            fullWidth
          />
        </Field>

        <Field label={mode === 'link' ? '本地目录路径' : '本地目录或 .tgz 路径'} htmlFor="local-mod-path">
          <div className="mod-path-row">
            <input
              id="local-mod-path"
              className="input mono"
              value={path}
              onChange={event => {
                setPath(event.target.value)
                setPreview(null)
                setErrorText(null)
              }}
              placeholder={mode === 'link' ? '/path/to/my-module' : '/path/to/my-module.tgz'}
              required
            />
            <Button disabled={!path.trim() || checking || busy} onClick={() => void handleInspect()}>
              {checking ? '检查中…' : '检查'}
            </Button>
          </div>
        </Field>

        {errorText && <p className="mod-inline-error">{errorText}</p>}

        {preview && (
          <div className="mod-local-preview">
            <KvList items={previewItems} />
          </div>
        )}
      </form>
    </Dialog>
  )
}
