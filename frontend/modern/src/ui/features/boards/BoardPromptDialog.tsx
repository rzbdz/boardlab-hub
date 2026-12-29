/** Prompt dialog for 拿锁 (用途), 排队 (用途), and 抢锁 (原因). */
import { useState } from 'react'
import type { Board } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { useShell } from '../../app/context.ts'
import { Button, Dialog, Field, displayHolder } from '../../components/index.ts'

export type BoardPrompt =
  | { kind: 'lock', board: Board }
  | { kind: 'queue', board: Board }
  | { kind: 'steal', board: Board }

export function BoardPromptDialog({
  prompt,
  onClose,
}: {
  prompt: BoardPrompt
  onClose: () => void
}) {
  const { run, you } = useShell()
  const [text, setText] = useState('')
  const value = text.trim()
  const { board } = prompt

  const holder = board.lease ? displayHolder(board.lease.holder, you) : null

  const meta = {
    lock: {
      title: `拿锁 ${board.name}`,
      description: '锁没有时间限制，用完请放锁；有人排队时会自动交给排在第一位的人。',
      label: '用途',
      placeholder: '例如：调试 U-Boot 网络',
      confirmText: '拿锁',
      danger: false,
    },
    queue: {
      title: `排队 ${board.name}`,
      description: holder
        ? `现在由 ${holder.label} 在用${board.lease?.purpose ? `（${board.lease.purpose}）` : ''}${board.waiters.length ? `，前面还有 ${board.waiters.length} 人` : ''}。轮到你时会自动把锁交给你。`
        : '轮到你时会自动把锁交给你。',
      label: '用途',
      placeholder: '例如：跑一遍启动回归',
      confirmText: '排队',
      danger: false,
    },
    steal: {
      title: `抢锁 ${board.name}`,
      description: holder
        ? `当前由 ${holder.label} 在用${board.lease?.purpose ? `（${board.lease.purpose}）` : ''}。抢锁会记录下来，原使用者会收到通知；排队顺序不变。`
        : '抢锁会记录下来并通知原使用者。',
      label: '原因',
      placeholder: '写明为什么要抢',
      confirmText: '抢锁',
      danger: true,
    },
  }[prompt.kind]

  const submit = async () => {
    if (!value) return
    onClose()
    if (prompt.kind === 'lock') {
      await run('已拿锁', () => api.lock(board.name, value))
    } else if (prompt.kind === 'queue') {
      await run('已排队', () => api.queue(board.name, value))
    } else {
      await run('已抢锁', () => api.steal(board.name, value))
    }
  }

  return (
    <Dialog
      title={meta.title}
      description={meta.description}
      onClose={onClose}
      actions={(
        <>
          <Button onClick={onClose}>取消</Button>
          <Button
            variant={meta.danger ? 'danger' : 'primary'}
            disabled={!value}
            onClick={() => void submit()}
          >
            {meta.confirmText}
          </Button>
        </>
      )}
    >
      <form
        onSubmit={event => {
          event.preventDefault()
          void submit()
        }}
      >
        <Field label={meta.label} htmlFor="board-prompt-input">
          <input
            id="board-prompt-input"
            className="input"
            autoFocus
            value={text}
            onChange={event => setText(event.target.value)}
            placeholder={meta.placeholder}
          />
        </Field>
      </form>
    </Dialog>
  )
}
