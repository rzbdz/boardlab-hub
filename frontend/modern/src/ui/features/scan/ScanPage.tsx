/** Scan page: pending proposals, slot selection list, lock-aware scan action, live steps and last result. */
import { useMemo, useState } from 'react'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import {
  Button,
  EmptyState,
  GroupedList,
  IconCheck,
  Panel,
  Row,
  SlotGlyph,
  displayHolder,
  type SlotTone,
} from '../../components/index.ts'
import { ProposalSection } from './ProposalSection.tsx'
import { ScanResultSection } from './ScanResultSection.tsx'

export function ScanPage() {
  const { state, you, busy, run, confirm, navigate } = useShell()
  const [selected, setSelected] = useState<number[]>(() =>
    state.slots
      .filter(slot => !state.boards.some(b => b.slot === slot.slot && !!b.lease))
      .map(slot => slot.slot),
  )

  const sortedSlots = useMemo(
    () => [...state.slots].sort((a, b) => a.slot - b.slot),
    [state.slots],
  )
  const lockedSlotSet = useMemo(
    () => new Set(state.boards.filter(b => b.slot !== null && !!b.lease).map(b => b.slot!)),
    [state.boards],
  )
  const selectableSlots = useMemo(
    () => new Set(sortedSlots.map(s => s.slot).filter(s => !lockedSlotSet.has(s))),
    [sortedSlots, lockedSlotSet],
  )
  const activeSelected = useMemo(
    () => selected.filter(slot => selectableSlots.has(slot)),
    [selected, selectableSlots],
  )

  const scan = state.scan
  const running = scan?.status === 'running'
  const blocked = useMemo(() => state.boards.filter(board => !!board.lease), [state.boards])
  const minor = state.firmware.find(item => item.soc === 'k3' && item.purpose === 'minor-board-info')

  const boardIn = (slotNum: number) => state.boards.find(board => board.slot === slotNum)

  const toggleSlot = (slotNum: number) => {
    if (running || lockedSlotSet.has(slotNum)) return
    setSelected(prev => {
      const current = prev.filter(s => selectableSlots.has(s))
      return current.includes(slotNum)
        ? current.filter(s => s !== slotNum)
        : [...current, slotNum].sort((a, b) => a - b)
    })
  }

  const blockedReason = useMemo(() => {
    if (blocked.length === 1) {
      const b = blocked[0]!
      const holder = displayHolder(b.lease!.holder, you).label
      return holder === '你'
        ? `${b.name} 正被你加锁，放锁后才能扫描`
        : `${b.name} 正被 ${holder} 加锁，放锁后才能扫描`
    }
    if (blocked.length > 1) {
      return `${blocked.map(b => b.name).join('、')} 正被加锁，放锁后才能扫描`
    }
    if (activeSelected.length === 0) return '请至少选择一个槽位'
    return null
  }, [blocked, you, activeSelected.length])

  const pageSub = running
    ? '正在扫描…'
    : state.proposals.length > 0
      ? `${state.proposals.length} 条待处理建议`
      : undefined

  return (
    <div className="stack-20">
      <div className="page-header scan-page-header">
        <div className="page-title-group">
          <h1 className="page-title">扫描</h1>
          {pageSub && <span className="page-sub">{pageSub}</span>}
        </div>
      </div>

      <ProposalSection proposals={state.proposals} />

      <section>
        <div className="section-label">选择槽位</div>
        {sortedSlots.length === 0 ? (
          <Panel>
            <EmptyState
              title="还没有槽位"
              description="请先到「模块」启用并配置带板子插槽功能的模块。"
              action={<Button variant="primary" onClick={() => navigate('modules')}>去模块</Button>}
            />
          </Panel>
        ) : (
          <Panel>
            <GroupedList>
              {sortedSlots.map(slot => {
                const board = boardIn(slot.slot)
                const locked = !!board?.lease
                const rowDisabled = running || locked
                const checked = !locked && activeSelected.includes(slot.slot)
                const tone: SlotTone = !board
                  ? 'empty'
                  : locked
                    ? (board.lease!.holder === you ? 'mine' : 'other')
                    : 'free'
                const metaParts: string[] = []
                if (board?.product) metaParts.push(board.product)
                if (!board && slot.kind === 'script' && slot.label) metaParts.push(slot.label)
                if (!slot.canFastboot) metaParts.push('只能复位')
                if (locked) {
                  const holder = displayHolder(board!.lease!.holder, you).label
                  metaParts.push(holder === '你' ? '你在用' : `${holder} 在用`)
                }
                if (!board && metaParts.length === 0) metaParts.push('空槽位')

                return (
                  <Row
                    key={slot.slot}
                    className={`scan-slot-row ${!board ? 'is-empty' : ''} ${rowDisabled ? 'is-disabled' : ''}`.trim()}
                    interactive={!rowDisabled}
                    role="checkbox"
                    aria-checked={checked}
                    aria-disabled={rowDisabled || undefined}
                    data-slot={slot.slot}
                    onActivate={rowDisabled ? undefined : () => toggleSlot(slot.slot)}
                  >
                    <SlotGlyph label={slot.slot} tone={tone} />
                    <div className="scan-row-main">
                      <div className="scan-row-title">{board ? board.name : `槽位 ${slot.slot} 空着`}</div>
                      <div className="scan-row-meta">{metaParts.join('，')}</div>
                    </div>
                    <span
                      className={`scan-check ${checked ? 'is-checked' : ''} ${rowDisabled ? 'is-disabled' : ''}`.trim()}
                      aria-hidden="true"
                    >
                      {checked && <IconCheck size={13} />}
                    </span>
                  </Row>
                )
              })}
            </GroupedList>

            <div className="scan-footer-box">
              <p className="scan-desc">
                逐个槽位进入 fastboot 识别串口和下载口并恢复正常启动（只能复位的槽位改按复位），不烧录也不改板上配置。
              </p>
              {!minor && (
                <p className="scan-warn">
                  未找到 K3 诊断固件，本次只能识别串口和下载口，读不到型号。
                </p>
              )}
              <div className="scan-action-row">
                {running ? (
                  <Button
                    variant="danger"
                    disabled={busy}
                    onClick={() => void run('已请求取消扫描', () => api.cancelScan(scan!.id))}
                  >
                    取消扫描
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    disabled={busy || !activeSelected.length || blocked.length > 0}
                    onClick={() => confirm({
                      title: '开始扫描',
                      action: '开始扫描',
                      toastLabel: '已开始扫描',
                      body: `将锁住槽位 ${activeSelected.join('、')}，停掉所有 serial-mux 守护进程，逐个切换到 fastboot、加载诊断镜像，结束后复位；只能复位的槽位会被复位两次。扫描期间别人不能使用这些板子。`,
                      run: () => api.scan(activeSelected),
                    })}
                  >
                    开始扫描
                  </Button>
                )}
                {!running && blockedReason && (
                  <span className="scan-reason">{blockedReason}</span>
                )}
              </div>
            </div>
          </Panel>
        )}
      </section>

      <ScanResultSection scan={scan} />
    </div>
  )
}
