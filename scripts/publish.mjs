#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const root = resolve(new URL('..', import.meta.url).pathname)
const args = new Map()
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i], process.argv[i + 1])
const source = resolve(args.get('--source') ?? '')
const id = args.get('--id')
const version = args.get('--version')
const tag = args.get('--tag')
const repository = args.get('--repository')
if (!source || !id || !version || !tag || !repository) throw new Error('用法：node scripts/publish.mjs --source <module-dir> --id <id> --version <version> --tag <release-tag> --repository <owner/repo>')
if (!existsSync(join(source, 'index.ts')) && !existsSync(join(source, 'index.js')) && !existsSync(join(source, 'index.mjs'))) throw new Error('模块目录必须包含 index.ts、index.js 或 index.mjs')
const manifest = JSON.parse(readFileSync(join(source, 'manifest.json'), 'utf8'))
if (manifest.id !== id || manifest.version !== version) throw new Error('模块 manifest id/version 与发布参数不一致')
const compareVersions = (left, right) => {
  const a = String(left).split('.').map(Number), b = String(right).split('.').map(Number)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0)
    if (diff) return diff
  }
  return 0
}
const out = join(root, 'dist', `${id}-${version}.tgz`)
mkdirSync(join(root, 'dist'), { recursive: true })
execFileSync('tar', ['-czf', out, '-C', source, '--exclude=node_modules', '.'])
const hash = createHash('sha256')
hash.update(readFileSync(out))
const registryPath = join(root, 'dist', 'registry.json')
const registry = JSON.parse(readFileSync(registryPath, 'utf8'))
registry.schema = 1
registry.schemaVersion = 1
registry.name ??= 'BoardLab public module hub'
registry.updatedAt = new Date().toISOString()
registry.generatedAt = registry.updatedAt
const downloadUrl = `https://github.com/${repository}/releases/download/${tag}/${basename(out)}`
const sha256 = hash.digest('hex')
const entry = (registry.modules ?? []).find(item => item.id === id)
const versions = (entry?.versions ?? (entry?.version ? [{ version: entry.version, downloadUrl: entry.downloadUrl, sha256: entry.sha256 }] : []))
  .filter(item => item.version !== version)
versions.push({ version, downloadUrl, sha256 })
registry.modules = (registry.modules ?? []).filter(item => item.id !== id)
registry.modules.push({
  id,
  name: manifest.name,
  category: manifest.category,
  description: manifest.description ?? '',
  contracts: manifest.contracts ?? [],
  version,
  downloadUrl,
  sha256,
  versions: versions.sort((a, b) => compareVersions(a.version, b.version)),
})
registry.modules.sort((a, b) => `${a.id}@${a.version}`.localeCompare(`${b.id}@${b.version}`))
writeFileSync(registryPath, `${JSON.stringify(registry, null, 2)}\n`)
console.log(`${out}\n${registry.modules.at(-1).sha256}`)
