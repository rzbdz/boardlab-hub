/** Helpers for the Modules feature: category icons, source labels, update checks and formatting. */
import type { ReactNode } from 'react'
import { compareSemver } from '../../../shared/semver.ts'
import type { MarketModule, MarketModuleSourceOffer, ModuleInfo } from '../../../shared/types.ts'
import {
  IconCpu,
  IconGlobe,
  IconModules,
  IconRadar,
  IconSliders,
  IconTerminal,
  IconZap,
} from '../../components/index.ts'

const CATEGORY_LABELS: Record<string, string> = {
  all: '全部',
  console: '控制台',
  control: '控制',
  power: '电源控制',
  firmware: '固件',
  tools: '工具',
  remote: '远程互联',
  lab: '实验室',
  notify: '通知',
}

export function moduleCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category
}

export function moduleExclusiveGroups(mod: ModuleInfo): string[] {
  const groups = new Set<string>()
  if (mod.manifest.capabilities?.includes('console-backend')) {
    groups.add('console-backend')
  }
  if (typeof mod.manifest.exclusiveGroup === 'string' && mod.manifest.exclusiveGroup.trim()) {
    groups.add(mod.manifest.exclusiveGroup.trim())
  }
  return [...groups]
}

export function findConflictingEnabledModules(modules: ModuleInfo[], target: ModuleInfo): ModuleInfo[] {
  const groups = new Set(moduleExclusiveGroups(target))
  if (groups.size === 0) return []
  return modules.filter(
    other => other.enabled
      && other.manifest.id !== target.manifest.id
      && moduleExclusiveGroups(other).some(g => groups.has(g)),
  )
}

export function moduleIcon(category: string, id?: string): ReactNode {
  if (id === 'tools-scan') return <IconRadar size={18} />
  switch (category) {
    case 'console': return <IconTerminal size={18} />
    case 'control':
    case 'power': return <IconZap size={18} />
    case 'firmware': return <IconCpu size={18} />
    case 'tools': return <IconSliders size={18} />
    case 'remote':
    case 'lab':
    case 'notify': return <IconGlobe size={18} />
    default: return <IconModules size={18} />
  }
}

export function sourceOriginLabel(mod: ModuleInfo): string {
  if (mod.installKind === 'local-link') return '本地链接'
  if (mod.installKind === 'local-copy') return '本地复制'
  if (mod.installKind === 'legacy') return '本地目录'
  if (mod.sourceName) return mod.sourceName
  if (mod.sourceId) return mod.sourceId
  return '本地'
}

export function localInstallBadge(mod: ModuleInfo): { label: string, title: string } | null {
  if (mod.installKind === 'local-link') {
    return { label: '本地链接', title: `本地链接目录：${mod.dir}` }
  }
  if (mod.installKind === 'local-copy') {
    return { label: '本地复制', title: '从本机目录或压缩包复制安装' }
  }
  if (mod.installKind === 'legacy') {
    return { label: '本地目录', title: `本地目录：${mod.dir}` }
  }
  return null
}

export function findUpdateOffer(
  mod: ModuleInfo,
  marketById: Map<string, MarketModule>,
): MarketModuleSourceOffer | null {
  const entry = marketById.get(mod.manifest.id)
  if (!entry) return null
  const current = mod.installedVersion ?? mod.manifest.version
  const bound = mod.sourceId
    ? entry.sources.find(s => s.sourceId === mod.sourceId)
    : entry.sources[0]
  if (!bound || compareSemver(bound.latestVersion, current) <= 0) return null
  return bound
}

export function formatBytes(size: number | null): string {
  if (size === null || !Number.isFinite(size)) return '未知大小'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(2)} MB`
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  const chunk = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function formatActionResult(res: unknown): { text: string, pre: boolean } {
  if (res === null || res === undefined) return { text: '执行成功。', pre: false }
  if (typeof res === 'string') return { text: res, pre: false }
  if (typeof res === 'object' && 'message' in res && typeof (res as { message?: unknown }).message === 'string') {
    const msg = (res as { message: string }).message.trim()
    if (msg) return { text: msg, pre: false }
  }
  return { text: JSON.stringify(res, null, 2), pre: true }
}

export function isCustomSlotsModule(id: string): boolean {
  return id === 'control-custom-slots' || id === 'power-custom-slots'
}

export function isHaModule(id: string): boolean {
  return id === 'control-home-assistant' || id === 'power-home-assistant'
}

export function middleTruncate(text: string, maxLen = 52): string {
  if (text.length <= maxLen) return text
  const keep = maxLen - 1
  const head = Math.ceil(keep * 0.55)
  const tail = keep - head
  return `${text.slice(0, head)}…${text.slice(text.length - tail)}`
}

export function normalizeChineseParens(text: string): string {
  return text.replace(/\s*\(([^()]+)\)/g, '（$1）')
}
