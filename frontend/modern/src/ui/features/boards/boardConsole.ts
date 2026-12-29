import type { ModuleInfo } from '../../../shared/types.ts'

export type BoardSheetTab = 'overview' | 'conn' | 'logs' | 'console' | `console:${string}`
type ConsoleTab = { key: 'console' | `console:${string}`, label: string, view?: { moduleId: string, entry: string } }

export function boardConsoleTabs(modules: ModuleInfo[], canConsole: boolean): ConsoleTab[] {
  if (!canConsole) return []
  const views = modules.flatMap(({ enabled, manifest }) => {
    const view = manifest.ui?.consoleView
    return enabled && view?.entry ? [{ manifest, view }] : []
  }).sort((a, b) =>
    Number(!a.manifest.capabilities?.includes('console-backend')) - Number(!b.manifest.capabilities?.includes('console-backend'))
    || a.manifest.name.localeCompare(b.manifest.name),
  )
  if (!views.length) return [{ key: 'console', label: '控制台' }]
  return views.map(({ manifest, view }) => ({
    key: `console:${manifest.id}`,
    label: view.label || (views.length > 1 ? manifest.name : '控制台'),
    view: { moduleId: manifest.id, entry: view.entry },
  }))
}

export function resolveBoardConsole(tabs: ConsoleTab[], tab: BoardSheetTab): ConsoleTab | undefined {
  if (tab === 'console') return tabs[0]
  if (tab.startsWith('console:')) return tabs.find(item => item.key === tab) ?? tabs[0]
}
