import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'

const out = new URL('./dist/', import.meta.url)
await rm(out, { recursive: true, force: true })
await mkdir(new URL('icons/', out), { recursive: true })
const copy = (source, name) => copyFile(source, new URL(name, out))

for (const name of ['index.html', 'app.css', 'app.js', 'model.js', 'drawing.js', 'walk.js'])
  await copy(`web/${name}`, name)
for (const name of ['three.module.js', 'three.core.js'])
  await copy(`node_modules/three/build/${name}`, name)
await copy(
  'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
  'manrope.woff2',
)

const icons = new Set()
for (const file of ['web/index.html', 'web/app.js']) {
  const source = await readFile(file, 'utf8')
  for (const [, name] of source.matchAll(/data-icon="([a-z0-9-]+)"/g)) icons.add(name)
}
for (const name of icons)
  await copy(`node_modules/lucide-static/icons/${name}.svg`, `icons/${name}.svg`)

const licenses = []
for (const name of ['three', 'lucide-static', '@fontsource-variable/manrope'])
  licenses.push(name, await readFile(`node_modules/${name}/LICENSE`, 'utf8'))
await writeFile(new URL('LICENSES.txt', out), licenses.join('\n\n'))
