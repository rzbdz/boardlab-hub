/** Module files section inside ModuleSheet: replace via base64 upload and restore defaults. */
import { useState } from 'react'
import type { ModuleUiFileState } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button } from '../../components/index.ts'
import { arrayBufferToBase64, formatBytes } from './moduleHelpers.tsx'

export function ModuleFilesSection({
  moduleId,
  files,
  onReload,
}: {
  moduleId: string
  files: ModuleUiFileState[]
  onReload: () => Promise<void>
}) {
  const { busy, run, toast } = useShell()
  const [uploadingKey, setUploadingKey] = useState<string | null>(null)

  if (files.length === 0) return null

  const handleUpload = async (fileState: ModuleUiFileState, file: File) => {
    setUploadingKey(fileState.key)
    try {
      const contentBase64 = arrayBufferToBase64(await file.arrayBuffer())
      await run(`已替换 ${fileState.label}`, async () => {
        await api.uploadModuleFile(moduleId, fileState.key, file.name, contentBase64)
        await onReload()
      })
    } catch (error) {
      toast((error as Error).message, true)
    } finally {
      setUploadingKey(null)
    }
  }

  return (
    <div className="mod-sheet-section">
      <div className="mod-sheet-section-title">固件与文件</div>
      <div className="kv-list">
        {files.map(fileState => {
          const uploading = uploadingKey === fileState.key
          return (
            <div key={fileState.key} className="mod-file-item">
              <div className="mod-file-info">
                <div className="mod-file-label">
                  <span>{fileState.label}</span>
                  {fileState.isCustom && <span className="mod-file-custom">自定义</span>}
                </div>
                <div className="mod-file-sub mono">
                  {fileState.filename}，{formatBytes(fileState.size)}
                </div>
              </div>
              <div className="mod-file-actions">
                <label className={`btn mod-file-upload ${uploading || busy ? 'is-disabled' : ''}`.trim()}>
                  <span>{uploading ? '上传中…' : '替换'}</span>
                  <input
                    type="file"
                    accept={fileState.accept}
                    disabled={uploading || busy}
                    onChange={event => {
                      const picked = event.target.files?.[0]
                      event.target.value = ''
                      if (picked) void handleUpload(fileState, picked)
                    }}
                  />
                </label>
                {fileState.isCustom && (
                  <Button
                    disabled={busy || uploading}
                    onClick={() => void run(`已恢复默认：${fileState.label}`, async () => {
                      await api.restoreModuleFile(moduleId, fileState.key)
                      await onReload()
                    })}
                  >
                    恢复默认
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
