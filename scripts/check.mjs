import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
const root = new URL('..', import.meta.url).pathname
const path = join(root, 'dist', 'registry.json')
const registry = JSON.parse(readFileSync(path, 'utf8'))
if (registry.schema !== 1 || !Array.isArray(registry.modules)) throw new Error('invalid registry')
const seen = new Set()
for (const item of registry.modules) {
  if (!item.id || !item.version || !/^https:\/\//.test(item.downloadUrl) || !/^[a-f0-9]{64}$/.test(item.sha256)) throw new Error(`invalid module: ${item.id}`)
  const key = `${item.id}@${item.version}`
  if (seen.has(key)) throw new Error(`duplicate module: ${key}`)
  seen.add(key)
}
console.log(`hub registry: ${registry.modules.length} modules`)
