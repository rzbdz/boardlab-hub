import { useEffect, useState } from 'react'
import type { Board } from '../../../shared/types.ts'
import { api } from '../../api.ts'
import { SearchField } from '../../components/index.ts'

type LogResult = { lines: string[] } | { error: string }

export function BoardLogs({ board }: { board: Board }) {
  const boardName = board.name
  const die = board.chips[0]?.die
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<LogResult | null>(null)

  useEffect(() => {
    let current = true
    setResult(null)
    void api.log(boardName, die).then(
      value => { if (current) setResult(value) },
      (error: Error) => { if (current) setResult({ error: error.message }) },
    )
    return () => { current = false }
  }, [boardName, die])

  const text = query.trim().toLowerCase()
  const lines = result && 'lines' in result ? result.lines : []
  const filtered = lines.map((line, index) => ({ line, number: index + 1 }))
    .filter(({ line }) => line.toLowerCase().includes(text))

  return (
    <div className="board-log-workbench">
      <SearchField value={query} onChange={setQuery} placeholder="搜索日志关键词" label="搜索日志" />
      {!result ? <div className="board-log-empty" role="status">加载中…</div>
        : 'error' in result ? <div className="board-log-empty" role="alert">无法读取日志：{result.error}</div>
          : filtered.length === 0 ? <div className="board-log-empty" role="status">{lines.length ? '没有匹配的日志。' : '没有日志。'}</div>
            : (
              <pre className="board-log-lines" tabIndex={0} aria-label="串口日志">
                {filtered.map(({ line, number }) => (
                  <span className="board-log-line" key={number}>
                    <span className="board-log-number" aria-hidden="true">{number}</span>
                    <span className="board-log-text">{line}</span>
                  </span>
                ))}
              </pre>
            )}
    </div>
  )
}
