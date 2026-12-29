/** Theme management: light, dark, or system preference persisted in localStorage 'boards.theme'. */
import { useCallback, useEffect, useState } from 'react'

export type ThemePref = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

const THEME_KEY = 'boards.theme'

function readPref(): ThemePref {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved
  } catch {}
  return 'system'
}

function resolveTheme(pref: ThemePref): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') return pref
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyDom(pref: ThemePref, resolved: ResolvedTheme) {
  document.documentElement.dataset.theme = resolved
  document.documentElement.dataset.themePref = pref
}

export function useTheme(): {
  pref: ThemePref
  resolved: ResolvedTheme
  setPref: (next: ThemePref) => void
} {
  const [pref, setPrefState] = useState<ThemePref>(readPref)
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveTheme(readPref()))

  const setPref = useCallback((next: ThemePref) => {
    const nextResolved = resolveTheme(next)
    try { localStorage.setItem(THEME_KEY, next) } catch {}
    applyDom(next, nextResolved)
    setPrefState(next)
    setResolved(nextResolved)
  }, [])

  useEffect(() => {
    applyDom(pref, resolveTheme(pref))
    if (pref !== 'system' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      const nextResolved = mq.matches ? 'dark' : 'light'
      applyDom('system', nextResolved)
      setResolved(nextResolved)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [pref])

  return { pref, resolved, setPref }
}
