/** Serial Console component: SSE stream, die switcher, follow-scroll, lock-gated input. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { StatusDot } from './Primitives.tsx'
import { appPath } from '../api.ts'

export interface ConsoleDie {
  die: string
  online: boolean
}

export function Console({
  boardName,
  dies,
  canSend,
  onSend,
  onError,
}: {
  boardName: string
  dies: ConsoleDie[]
  canSend: boolean
  onSend: (die: string | undefined, text: string) => Promise<unknown>
  onError: (message: string) => void
}) {
  const onlineDies = dies.filter(d => d.online)
  const [selectedDie, setSelectedDie] = useState<string | undefined>(onlineDies[0]?.die)
  const [text, setText] = useState('')
  const [output, setOutput] = useState('')
  const [showTime, setShowTime] = useState(true)
  const [highlight, setHighlight] = useState(true)
  const [replayed, setReplayed] = useState(false)
  const [status, setStatus] = useState<'connecting' | 'live' | 'closed' | 'retry'>('connecting')
  const outputRef = useRef<HTMLPreElement>(null)
  const sendingRef = useRef(Promise.resolve())

  const activeDie = onlineDies.some(d => d.die === selectedDie) ? selectedDie : onlineDies[0]?.die

  useEffect(() => {
    if (!onlineDies.length) {
      setStatus('closed')
      return
    }
    const pre = outputRef.current
    if (!pre) return
    setOutput('')
    setReplayed(false)
    setStatus('connecting')

    const append = (chunk: string) => {
      const stick = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 12
      setOutput(current => (current + chunk).slice(-200_000))
      if (stick) requestAnimationFrame(() => { pre.scrollTop = pre.scrollHeight })
    }

    const query = activeDie
      ? appPath(`/api/console?board=${encodeURIComponent(boardName)}&die=${encodeURIComponent(activeDie)}`)
      : appPath(`/api/console?board=${encodeURIComponent(boardName)}`)
    const source = new EventSource(query)

    source.addEventListener('history', event => {
      const lines = JSON.parse((event as MessageEvent).data) as string[]
      append(lines.length ? `${lines.join('\n')}\n` : '')
      setReplayed(true)
      setStatus('live')
    })
    source.addEventListener('output', event => {
      append(JSON.parse((event as MessageEvent).data) as string)
    })
    source.addEventListener('closed', () => setStatus('closed'))
    source.onerror = () => setStatus('retry')

    return () => source.close()
  }, [boardName, activeDie, onlineDies.length])

  const submit = () => {
    if (!canSend || !onlineDies.length) return
    const line = text
    setText('')
    sendingRef.current = sendingRef.current
      .then(() => onSend(activeDie, line))
      .then(() => {}, error => {
        onError((error as Error).message)
        setText(current => current || line)
      })
  }

  const statusText = !onlineDies.length
    ? '没有在线串口'
    : { connecting: '连接中…', live: '实时串口', closed: '串口已关闭', retry: '连接中断，重试中…' }[status]

  const rail = useMemo(() => [
    { key: 'rom', label: '启动', hit: /boot rom|rom code|reset/i.test(output) },
    { key: 'loader', label: '加载器', hit: /u-boot|bootloader|loader/i.test(output) },
    { key: 'system', label: '系统', hit: /linux|kernel|login|shell/i.test(output) },
  ], [output])

  const renderLine = (line: string, index: number) => {
    const stamp = line.match(/^\[([^\]]+)\]\s?(.*)$/)
    const body = stamp?.[2] ?? line
    const parts = highlight ? body.split(/(error|failed|panic|warn(?:ing)?|success|ready)/gi) : [body]
    return (
      <span className="console-line" key={`${index}-${line.slice(0, 12)}`}>
        {showTime && <span className="console-time">{stamp?.[1] ?? '—'}</span>}
        <span className="console-line-text">
          {parts.map((part, partIndex) => /^(error|failed|panic)$/i.test(part)
            ? <mark className="console-highlight danger" key={partIndex}>{part}</mark>
            : /^(warn(?:ing)?|success|ready)$/i.test(part)
              ? <mark className="console-highlight attention" key={partIndex}>{part}</mark>
              : <span key={partIndex}>{part}</span>)}
        </span>
      </span>
    )
  }

  return (
    <div className="console-box">
      <div className="console-bar">
        <span className="console-live" data-testid="console-status">
          <StatusDot tone={status === 'live' ? 'online' : 'other'} />
          <span>{statusText}</span>
        </span>
        <div className="console-bar-right">
          <span className="console-replay">{replayed ? '已 replay' : '实时'}</span>
          <button type="button" className={`console-toggle ${showTime ? 'active' : ''}`} onClick={() => setShowTime(value => !value)}>时间</button>
          <button type="button" className={`console-toggle ${highlight ? 'active' : ''}`} onClick={() => setHighlight(value => !value)}>高亮</button>
          {onlineDies.length > 1 && (
            <div role="group" aria-label="芯片切换" style={{ display: 'inline-flex', gap: 4 }}>
              {onlineDies.map(d => (
                <button
                  key={d.die}
                  type="button"
                  className={`console-die-btn ${activeDie === d.die ? 'active' : ''}`}
                  onClick={() => setSelectedDie(d.die)}
                >
                  {d.die}
                </button>
              ))}
            </div>
          )}
          <span>{canSend ? '可输入' : '只读'}</span>
        </div>
      </div>

      <div className="console-rail" aria-label="启动阶段">
        {rail.map(stage => <span key={stage.key} className={`console-rail-stage ${stage.hit ? 'hit' : ''}`.trim()}>{stage.label}</span>)}
      </div>

      <pre ref={outputRef} className="console-output" data-testid="console-output">{output.split('\n').map((line, index) => renderLine(line, index))}</pre>

      <form
        className="console-input-row"
        onSubmit={event => {
          event.preventDefault()
          submit()
        }}
      >
        <span className="console-prompt" aria-hidden="true">&gt;</span>
        <input
          type="text"
          className="console-input"
          value={text}
          onChange={event => setText(event.target.value)}
          disabled={!canSend || !onlineDies.length}
          placeholder={!onlineDies.length ? '串口未连上' : canSend ? '输入命令后按回车' : '只读模式，拿锁后可输入'}
          aria-label="串口输入"
        />
      </form>
    </div>
  )
}
