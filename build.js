import { appendFile, copyFile, cp, mkdir, readFile, rm } from 'node:fs/promises'
import { createBuilder } from 'vite'

const pages = process.argv.includes('--pages')
process.env.PLANNER_TARGET = pages ? 'pages' : 'local'
const builder = await createBuilder()
await builder.buildApp()
const client = pages ? '.output/pages/client' : '.output/local/client'
await mkdir(`${client}/icons`, { recursive: true })
const icons = [
  'x',
  'trash-2',
  'plus',
  'grid-2x2',
  'box',
  'undo-2',
  'redo-2',
  'panel-right',
  'layers-2',
  'mouse-pointer-2',
  'hand',
  'square-plus',
  'door-open',
  'car-front',
  'house',
  'minus',
  'scan',
  'crosshair',
  'sparkles',
  'armchair',
  'terminal',
  'arrow-up',
]
for (const name of icons)
  await copyFile(`node_modules/lucide-static/icons/${name}.svg`, `${client}/icons/${name}.svg`)
for (const name of ['lucide-static', '@fontsource-variable/manrope']) {
  const license = await readFile(`node_modules/${name}/LICENSE`, 'utf8')
  await appendFile(`${client}/LICENSES.txt`, `\n\n${name}\n${license}`)
}
if (pages) {
  await rm('dist', { recursive: true, force: true })
  await cp(client, 'dist', { recursive: true })
}
