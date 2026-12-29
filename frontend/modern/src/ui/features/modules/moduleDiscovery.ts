import type { MarketModule, ModuleInfo } from '../../../shared/types.ts'

export function filterInstalledModules(modules: ModuleInfo[], query: string, category: string): ModuleInfo[] {
  const q = query.trim().toLowerCase()
  return modules.filter(mod => {
    const manifest = mod.manifest
    if (category !== 'all' && (manifest.category || 'other') !== category) return false
    if (!q) return true
    const haystack = `${manifest.name} ${manifest.id} ${manifest.description ?? ''} ${manifest.contracts.join(' ')} ${manifest.capabilities?.join(' ') ?? ''}`.toLowerCase()
    return haystack.includes(q)
  })
}

export function filterMarketModules(market: MarketModule[], query: string, category: string): MarketModule[] {
  const q = query.trim().toLowerCase()
  return market.filter(item => {
    if (category !== 'all' && (item.category || 'other') !== category) return false
    if (!q) return true
    const haystack = `${item.name} ${item.id} ${item.description ?? ''} ${item.author ?? ''} ${item.contracts.join(' ')}`.toLowerCase()
    return haystack.includes(q)
  })
}
