/** Seamless host frame for the active `category: "console"` module workbench UI. */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Board } from '../../../shared/types.ts'
import { appPath, identity } from '../../api.ts'

function readDocumentTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function ModuleConsoleFrame({
  moduleId,
  entry,
  label,
  board,
  canSend,
  onToast,
  onRefresh,
}: {
  moduleId: string
  entry: string
  label: string
  board: Board
  canSend: boolean
  onToast: (text: string, error?: boolean) => void
  onRefresh: () => Promise<void>
}) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [theme, setTheme] = useState<'light' | 'dark'>(readDocumentTheme)
  const initialThemeRef = useRef(theme)

  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(readDocumentTheme()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  const postContext = useCallback(() => {
    const win = frameRef.current?.contentWindow
    if (!win) return
    const payload = {
      type: 'boardlab:console-context',
      board,
      dies: board.chips.map(c => ({ die: c.die, online: c.online })),
      canSend,
      user: identity.get(),
      theme,
    }
    win.postMessage(payload, window.location.origin)
    win.postMessage({ type: 'boardlab:theme', theme }, window.location.origin)
  }, [board, canSend, theme])

  useEffect(() => {
    postContext()
  }, [postContext])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      const data = event.data
      if (!data || typeof data !== 'object') return
      if (data.type === 'boardlab:toast' && typeof data.text === 'string') {
        onToast(data.text, Boolean(data.error))
      } else if (data.type === 'boardlab:refresh') {
        void onRefresh()
      } else if (data.type === 'boardlab:console-ready') {
        postContext()
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [onToast, onRefresh, postContext])

  const relEntry = entry.replace(/^\/+/, '').replace(/^ui\//, '') || 'index.html'
  const q = new URLSearchParams({ board: board.name, theme: initialThemeRef.current })
  const src = appPath(`/api/modules/${encodeURIComponent(moduleId)}/ui/${relEntry}?${q.toString()}`)
  const [loadedSrc, setLoadedSrc] = useState('')
  const ready = loadedSrc === src

  return (
    <div className="board-console-host">
      <iframe
        ref={frameRef}
        key={`${moduleId}:${board.name}`}
        className={`board-console-frame ${ready ? 'is-ready' : ''}`.trim()}
        src={src}
        title={`${board.name} ${label}`}
        onLoad={() => {
          setLoadedSrc(src)
          postContext()
        }}
      />
    </div>
  )
}
