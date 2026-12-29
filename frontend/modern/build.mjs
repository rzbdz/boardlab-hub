import { cp, mkdir } from 'node:fs/promises'
import { build } from 'esbuild'

await mkdir('ui', { recursive: true })
await build({
  entryPoints: ['src/ui/main.tsx'],
  outfile: 'ui/main.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  jsx: 'automatic',
  target: 'es2022',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
})
for (const asset of ['index.html', 'styles', 'fonts']) {
  await cp('src/ui/' + asset, 'ui/' + asset, { recursive: true })
}
