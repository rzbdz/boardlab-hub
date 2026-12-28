import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
const root = new URL('..', import.meta.url).pathname
const path = join(root, 'dist', 'registry.json')
const registry = JSON.parse(readFileSync(path, 'utf8'))
if (registry.schema !== 1 || registry.schemaVersion !== 1 || !Array.isArray(registry.modules)) throw new Error('invalid registry')
const compareVersions = (left, right) => {
  const a = String(left).split('.').map(Number), b = String(right).split('.').map(Number)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0)
    if (diff) return diff
  }
  return 0
}
const seen = new Set()
for (const item of registry.modules) {
  if (!item.id || !item.name || !item.category || !Array.isArray(item.contracts) || !Array.isArray(item.versions) || !item.versions.length) throw new Error(`incomplete module: ${item.id}`)
  for (const version of item.versions) {
    if (!version.version || !/^https:\/\//.test(version.downloadUrl) || !/^[a-f0-9]{64}$/.test(version.sha256)) throw new Error(`invalid module version: ${item.id}`)
    const key = `${item.id}@${version.version}`
    if (seen.has(key)) throw new Error(`duplicate module version: ${key}`)
    seen.add(key)
  }
  const latest = item.versions.reduce((best, value) => compareVersions(value.version, best.version) > 0 ? value : best)
  if (item.version !== latest.version || item.downloadUrl !== latest.downloadUrl || item.sha256 !== latest.sha256) throw new Error(`latest version fields disagree: ${item.id}`)
}
console.log(`hub registry: ${registry.modules.length} modules`)
