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
if (!existsSync(join(source, 'index.ts')) && !existsSync(join(source, 'index.js'))) throw new Error('模块目录必须包含 index.ts 或 index.js')
const out = join(root, 'dist', `${id}-${version}.tgz`)
mkdirSync(join(root, 'dist'), { recursive: true })
execFileSync('tar', ['-czf', out, '-C', source, '--exclude=node_modules', '.'])
const hash = createHash('sha256')
hash.update(readFileSync(out))
const registryPath = join(root, 'dist', 'registry.json')
const registry = JSON.parse(readFileSync(registryPath, 'utf8'))
registry.schema = 1
registry.generatedAt = new Date().toISOString()
registry.modules = (registry.modules ?? []).filter(item => !(item.id === id && item.version === version))
registry.modules.push({ id, version, downloadUrl: `https://github.com/${repository}/releases/download/${tag}/${basename(out)}`, sha256: hash.digest('hex') })
registry.modules.sort((a, b) => `${a.id}@${a.version}`.localeCompare(`${b.id}@${b.version}`))
writeFileSync(registryPath, `${JSON.stringify(registry, null, 2)}\n`)
console.log(`${out}\n${registry.modules.at(-1).sha256}`)
