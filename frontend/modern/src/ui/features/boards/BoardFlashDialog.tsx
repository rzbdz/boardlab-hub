/** Unified Fastboot partition flash / RAM boot dialog for local and remote boards. */
import { useCallback, useEffect, useState } from 'react'
import type { Board } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button, Dialog, Field, Segmented, StatusDot, type SegmentedOption } from '../../components/index.ts'

export function BoardFlashDialog({
  board,
  onClose,
}: {
  board: Board
  onClose: () => void
}) {
  const { toast, refresh } = useShell()
  const canFlash = !board.remote || board.remote.permissions.flash
  const canBoot = !board.remote || board.remote.permissions.ramBoot
  const [mode, setMode] = useState<'flash' | 'boot'>(canFlash ? 'flash' : 'boot')
  const [die, setDie] = useState(board.chips[0]?.die ?? 'die0')
  const [partition, setPartition] = useState('boot')
  const [reboot, setReboot] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [running, setRunning] = useState(false)
  const [present, setPresent] = useState<boolean | null>(null)
  const [statusLabel, setStatusLabel] = useState('正在检测 fastboot 状态…')
  const [output, setOutput] = useState<string | null>(null)

  const checkStatus = useCallback(async () => {
    setStatusLabel('检测中…')
    try {
      const s = await api.fastbootStatus(board.name, die)
      setPresent(s.present)
      setStatusLabel(s.present
        ? `fastboot 已就绪（下载口 ${s.usbPath ?? '-'}${s.usbId ? `，${s.usbId}` : ''}）`
        : `未检测到 fastboot 设备（下载口 ${s.usbPath ?? '未登记'}）`)
    } catch (error) {
      setPresent(false)
      setStatusLabel(`检测失败：${(error as Error).message}`)
    }
  }, [board.name, die])

  useEffect(() => {
    void checkStatus()
  }, [checkStatus])

  const modeOptions: Array<SegmentedOption<'flash' | 'boot'>> = [
    ...(canFlash ? [{ key: 'flash' as const, label: 'Fastboot 刷写分区' }] : []),
    ...(canBoot ? [{ key: 'boot' as const, label: 'RAM 内存启动' }] : []),
  ]

  const submit = async () => {
    if (!file) return
    setRunning(true)
    setOutput(null)
    try {
      const res = mode === 'flash'
        ? await api.flashUpload(board.name, partition.trim(), file, { die, reboot })
        : await api.bootUpload(board.name, file, { die })
      setOutput(res.output || '执行完成')
      toast(mode === 'flash' ? `已刷写 ${board.name} 分区 ${partition.trim()}` : `已内存启动 ${board.name}`)
      void refresh()
    } catch (error) {
      const msg = (error as Error).message
      toast(msg, true)
      setOutput(`失败：${msg}`)
    } finally {
      setRunning(false)
    }
  }

  return (
    <Dialog
      title={`刷写 / 启动 ${board.name}`}
      description="通过 boardd 统一接口检测并操作本地或远端 fastboot 设备。"
      onClose={onClose}
      actions={(
        <>
          <Button onClick={onClose}>关闭</Button>
          <Button
            variant="primary"
            disabled={running || !file || (mode === 'flash' && (!partition.trim() || !canFlash)) || (mode === 'boot' && !canBoot)}
            onClick={() => void submit()}
          >
            {running ? '执行中…' : mode === 'flash' ? '开始刷写' : '开始启动'}
          </Button>
        </>
      )}
    >
      <div className="stack-16">
        <div className="flash-status-row">
          <StatusDot tone={present ? 'free' : 'other'} label={statusLabel} />
          <Button disabled={running} onClick={() => void checkStatus()}>刷新检测</Button>
        </div>

        {modeOptions.length > 1 && (
          <Segmented label="操作模式" options={modeOptions} value={mode} onChange={setMode} />
        )}

        {board.chips.length > 1 && (
          <Field label="目标芯片" htmlFor="flash-die">
            <select id="flash-die" className="input" value={die} disabled={running} onChange={e => setDie(e.target.value)}>
              {board.chips.map(c => <option key={c.die} value={c.die}>{c.die}</option>)}
            </select>
          </Field>
        )}

        {mode === 'flash' && (
          <>
            <Field label="目标分区名" htmlFor="flash-partition">
              <input
                id="flash-partition"
                className="input"
                value={partition}
                disabled={running}
                onChange={e => setPartition(e.target.value)}
                placeholder="例如：boot、rootfs、uboot"
              />
            </Field>
            <label className="check-row">
              <input type="checkbox" checked={reboot} disabled={running} onChange={e => setReboot(e.target.checked)} />
              <span>刷写完成后自动执行 fastboot reboot</span>
            </label>
          </>
        )}

        <Field
          label={mode === 'flash' ? '分区镜像文件' : '内核镜像文件（启用默认引导固件模块时自动附带 FSBL 与 U-Boot）'}
          htmlFor="flash-file"
        >
          <input
            id="flash-file"
            type="file"
            className="input"
            disabled={running}
            onChange={e => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>

        {output && (
          <div>
            <span className="field-label">执行输出</span>
            <pre className="flash-output">{output}</pre>
          </div>
        )}
      </div>
    </Dialog>
  )
}
