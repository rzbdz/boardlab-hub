/** Lightweight SemVer 2.0.0 comparison shared by boardd and the web UI. */
export function compareSemver(a: string, b: string): number {
  const parse = (raw: string) => {
    const clean = raw.trim().replace(/^v/i, '').split('+', 1)[0] ?? ''
    const dash = clean.indexOf('-')
    const coreStr = dash >= 0 ? clean.slice(0, dash) : clean
    const preStr = dash >= 0 ? clean.slice(dash + 1) : ''
    const core = coreStr.split('.').map(part => (/^\d+$/.test(part) ? Number(part) : part))
    const pre = preStr ? preStr.split('.').map(part => (/^\d+$/.test(part) ? Number(part) : part)) : []
    return { core, pre }
  }

  const pa = parse(a)
  const pb = parse(b)
  const coreLen = Math.max(pa.core.length, pb.core.length)
  for (let i = 0; i < coreLen; i++) {
    const va = pa.core[i] ?? 0
    const vb = pb.core[i] ?? 0
    if (va === vb) continue
    if (typeof va === 'number' && typeof vb === 'number') return va - vb
    return String(va).localeCompare(String(vb))
  }

  if (pa.pre.length === 0 && pb.pre.length === 0) return 0
  if (pa.pre.length === 0) return 1
  if (pb.pre.length === 0) return -1

  const preLen = Math.max(pa.pre.length, pb.pre.length)
  for (let i = 0; i < preLen; i++) {
    const va = pa.pre[i]
    const vb = pb.pre[i]
    if (va === undefined) return -1
    if (vb === undefined) return 1
    if (va === vb) continue
    if (typeof va === 'number' && typeof vb === 'number') return va - vb
    if (typeof va === 'number') return -1
    if (typeof vb === 'number') return 1
    return String(va).localeCompare(String(vb))
  }
  return 0
}
