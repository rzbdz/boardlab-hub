/** Pure helpers for board status, slot capabilities, problems, and display strings. */
import type { Board, Slot } from '../../../shared/types.ts'
import { displayHolder, type SlotTone } from '../../components/index.ts'

export const BOARD_MODE_LABEL: Record<Board['mode'], string> = {
  unknown: '状态未知',
  normal: '已复位',
  resetting: '复位中',
  fastboot: 'fastboot 模式',
}

export interface BoardRowMeta {
  tone: SlotTone
  stateLabel: string
  stateTooltip?: string
  secondaryLine: string
  problem: string | null
  mine: boolean
  queuePosition: number
  hasOnlineSerial: boolean
  canControl: boolean
  canReset: boolean
  canFastboot: boolean
  canConsole: boolean
  canSteal: boolean
  canFlash: boolean
  canBoot: boolean
  slot: Slot | undefined
  glyphText: string
}

export function boardProblem(board: Board): string | null {
  if (board.remote && !board.remote.connected) return '远端已断连'
  if (!board.chips.length) return '没有登记串口'
  const offline = board.chips.find(c => !c.online)
  if (offline) return `${offline.die} 串口没连上`
  const gate = board.chips.find(c => c.online && c.gateError)
  if (gate) return `${gate.die} 串口闸门未生效`
  return null
}

export function getBoardRowMeta(board: Board, slots: Slot[], you: string): BoardRowMeta {
  const remote = board.remote ?? null
  const slot = !remote && board.slot !== null ? slots.find(item => item.slot === board.slot) : undefined
  const mine = board.lease?.holder === you
  const queuePosition = board.waiters.findIndex(w => w.holder === you)
  const hasOnlineSerial = board.chips.some(c => c.online) && (!remote || remote.connected)
  const hasDownloadPort = board.chips.some(c => Boolean(c.downloadUsbPath))
  const canControl = !remote || (remote.connected && remote.permissions.control)
  const canReset = remote ? (remote.connected && remote.permissions.control && remote.canReset) : board.lab ? true : !!slot?.canReset
  const canFastboot = remote ? (remote.connected && remote.permissions.control && remote.canFastboot) : board.lab ? true : !!slot?.canFastboot
  const canConsole = hasOnlineSerial && (!remote || remote.permissions.consoleRead)
  const canSteal = !remote || (remote.connected && remote.permissions.control && remote.permissions.steal)
  const canFlash = hasDownloadPort && (!remote || (remote.connected && remote.permissions.flash))
  const canBoot = hasDownloadPort && (!remote || (remote.connected && remote.permissions.ramBoot))
  const problem = boardProblem(board)

  let tone: SlotTone
  let stateLabel: string
  let stateTooltip: string | undefined

  if (problem) {
    tone = 'problem'
    stateLabel = problem
  } else if (mine) {
    tone = 'mine'
    stateLabel = board.waiters.length ? `你在用，${board.waiters.length} 人排队` : '你在用'
  } else if (board.lease) {
    tone = 'other'
    const holder = displayHolder(board.lease.holder, you)
    stateTooltip = holder.tooltip
    const queueSuffix = queuePosition >= 0
      ? `，你排第 ${queuePosition + 1} 位`
      : board.waiters.length > 0
        ? `，${board.waiters.length} 人排队`
        : ''
    stateLabel = `${holder.label} 在用${queueSuffix}`
  } else {
    tone = 'free'
    stateLabel = '空闲'
  }

  const productText = board.product ?? '型号未知'
  const locationText = remote
    ? `远端 ${remote.peerLabel}${remote.remoteSlot !== null ? `，槽位 ${remote.remoteSlot}` : ''}`
    : board.lab
      ? `实验室 ${board.lab.id}，${board.lab.device}`
      : `槽位 ${board.slot ?? '—'}${slot?.label ? `（${slot.label}）` : ''}`

  let secondaryLine: string
  if (board.lease && !problem) {
    const holder = displayHolder(board.lease.holder, you)
    secondaryLine = board.lease.purpose
      ? `${productText}，${holder.label}：${board.lease.purpose}`
      : `${productText}，${locationText}`
  } else {
    secondaryLine = `${productText}，${locationText}`
  }

  const glyphText = remote
    ? (remote.remoteSlot !== null ? String(remote.remoteSlot) : remote.peerLabel.slice(0, 2).toUpperCase())
    : board.slot !== null
      ? String(board.slot)
      : board.lab?.device.slice(0, 2).toUpperCase() ?? '—'

  return {
    tone,
    stateLabel,
    stateTooltip,
    secondaryLine,
    problem,
    mine,
    queuePosition,
    hasOnlineSerial,
    canControl,
    canReset,
    canFastboot,
    canConsole,
    canSteal,
    canFlash,
    canBoot,
    slot,
    glyphText,
  }
}

export function boardControlLabel(board: Board, slot: Slot | undefined): string {
  if (board.remote) return `远端节点 ${board.remote.peerLabel}${board.remote.remoteSlot !== null ? `（槽位 ${board.remote.remoteSlot}）` : ''}`
  if (board.lab) return `远程实验室 ${board.lab.id}`
  if (!slot) return '未绑定控制槽位'
  if (slot.kind === 'ha') return slot.canFastboot ? 'Home Assistant 控制器' : 'Home Assistant（只能复位）'
  const name = slot.label || '自定义脚本'
  return slot.canFastboot ? name : `${name}（只能复位）`
}
