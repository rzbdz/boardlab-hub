/** Shared `⋯` action menu builder for board rows and the board detail sheet header. */
import type { Board, Slot } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import type { ConfirmOptions } from '../../app/context.ts'
import { displayHolder, type MenuItem } from '../../components/index.ts'
import type { BoardPrompt } from './BoardPromptDialog.tsx'
import { getBoardRowMeta } from './boardState.ts'

export function buildBoardMenu(options: {
  board: Board
  slots: Slot[]
  you: string
  busy: boolean
  run: (label: string, fn: () => Promise<unknown>) => Promise<boolean>
  confirm: (opts: ConfirmOptions) => void
  onPrompt: (prompt: BoardPrompt) => void
  onOpenSheet?: (tab: 'overview' | 'console') => void
  excludePrimary?: boolean
}): MenuItem[] {
  const { board, slots, you, busy, run, confirm, onPrompt, onOpenSheet, excludePrimary = false } = options
  const meta = getBoardRowMeta(board, slots, you)
  const nextWaiter = board.waiters[0]
  const nextLabel = nextWaiter ? displayHolder(nextWaiter.holder, you).label : null

  const items: MenuItem[] = []
  if (onOpenSheet) {
    items.push({ label: '查看详情', onSelect: () => onOpenSheet('overview') })
    if (meta.canConsole) {
      items.push({
        label: '打开控制台',
        onSelect: () => onOpenSheet('console'),
      })
    }
  }

  const pushSeparator = () => {
    if (items.length > 0 && items[items.length - 1]?.kind !== 'separator') {
      items.push({ kind: 'separator' })
    }
  }

  if (meta.mine) {
    pushSeparator()
    items.push({
      label: '复位',
      disabled: busy || !meta.canReset,
      onSelect: () => confirm({
        title: `复位 ${board.name}`,
        body: '板子会立即重启。',
        action: '复位',
        toastLabel: '已复位',
        run: () => api.reset(board.name),
      }),
    })
    if (meta.canFastboot) {
      items.push({
        label: '进入 fastboot',
        disabled: busy,
        onSelect: () => confirm({
          title: `${board.name} 进入 fastboot`,
          body: '板子会重启进入 boot ROM 下载模式。',
          action: '进入 fastboot',
          toastLabel: '已进入 fastboot',
          run: () => api.fastboot(board.name),
        }),
      })
    }
    if (!excludePrimary && meta.canConsole) {
      pushSeparator()
      items.push({
        label: nextLabel ? `放锁给 ${nextLabel}` : '放锁',
        disabled: busy || !meta.canControl,
        onSelect: () => void run(nextLabel ? `已放锁，已交给 ${nextLabel}` : '已放锁', () => api.unlock(board.name)),
      })
    }
  } else if (board.lease) {
    if (meta.queuePosition >= 0) {
      pushSeparator()
      items.push({
        label: '退出排队',
        disabled: busy || !meta.canControl,
        onSelect: () => void run('已退出排队', () => api.unqueue(board.name)),
      })
    } else if (!excludePrimary) {
      pushSeparator()
      items.push({
        label: '排队',
        disabled: busy || !meta.canControl,
        onSelect: () => onPrompt({ kind: 'queue', board }),
      })
    }
    if (meta.canSteal) {
      pushSeparator()
      items.push({
        label: '抢锁',
        danger: true,
        disabled: busy,
        onSelect: () => onPrompt({ kind: 'steal', board }),
      })
    }
  } else if (!excludePrimary) {
    pushSeparator()
    items.push({
      label: '拿锁',
      disabled: busy || !meta.canControl,
      onSelect: () => onPrompt({ kind: 'lock', board }),
    })
  }

  return items
}
