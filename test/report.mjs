import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const data = await readFile(process.argv[2], 'utf8')
const results = data.trim().split('\n').map(JSON.parse)
const variants = [...new Set(results.map((r) => r.target))].sort()
const trials = new Set(results.map((r) => r.trial))
assert.equal(results.length, variants.length * 2 * trials.size, 'Incomplete comparison')
assert.equal(new Set(results.map((r) => JSON.stringify([r.chrome, r.gpu, r.viewport]))).size, 1,
  'Different browser or GPU configuration')
const { chrome, gpu, viewport } = results[0]
const percentile = (values, p) => values.toSorted((a, b) => a - b)[Math.ceil(p * values.length) - 1]
const fmt = (n) => Number(n.toFixed(1))
function describe(items) {
  const low = fmt(Math.min(...items))
  const high = fmt(Math.max(...items))
  return low === high ? `${low}` : `${fmt(percentile(items, 0.5))} (${low}–${high})`
}
function table(headers, rows) {
  console.log(`\n| ${headers.join(' | ')} |`)
  console.log(`| ${headers.map(() => '---').join(' | ')} |`)
  for (const row of rows) console.log(`| ${row.join(' | ')} |`)
}
console.log(`Chrome ${chrome}, ${viewport.width} × ${viewport.height}, ${gpu.width} × ${gpu.height} canvas. ${gpu.renderer}.`)
console.log(`\n${trials.size} trials per target and fixture. Medians (min–max) of per-run results, nearest-rank percentiles. Times in ms. Targets numbered from 0 in command-line order.`)
for (const fixture of ['sample', 'large']) {
  console.log(`\n## ${fixture === 'sample' ? 'Sample' : '72 rooms'}`)
  const timings = [], interactions = [], resources = []
  for (const target of variants) {
    const runs = results.filter((r) => r.target === target && r.fixture === fixture)
    assert.equal(new Set(runs.map((r) => r.trial)).size, trials.size)
    const stats = (fn) => describe(runs.map(fn))
    timings.push([
      target, stats((r) => r.editable), stats((r) => r.entry),
      stats((r) => r.startup.transferred / 1024), stats((r) => r.startup.js / 1024),
      stats((r) => (r.afterWalk.transferred - r.beforeWalk.transferred) / 1024),
      stats((r) => r.afterWalk.transferred / 1024),
    ])
    for (const action of ['drag', 'pan', 'zoom', 'walk']) {
      const frames = runs.map((r) => r.frames[action])
      const samples = frames.flatMap((f) => f.intervals)
      const timing = (p) => describe(frames.map((f) => percentile(f.intervals, p)))
      interactions.push([
        target, action, timing(0.5), timing(0.95), fmt(Math.max(...samples)),
        `${samples.filter((t) => t > 16.7).length}/${samples.length}`,
        samples.filter((t) => t > 33.3).length,
        describe(frames.map((f) => f.changes)), describe(frames.map((f) => f.taskMs)),
      ])
    }
    const exits = (key, divisor = 1) => ['firstExit', 'lastExit']
      .map((phase) => stats((r) => r[phase][key] / divisor)).join(' → ')
    resources.push([
      target, ...['idle2D', 'idle3D', 'idleExit'].map((key) => stats((r) => r[key].taskMs)),
      stats((r) => r.idle3D.clears), stats((r) => r.idleExit.clears),
      exits('JSHeapUsedSize', 1024 ** 2), exits('Nodes'), exits('JSEventListeners'), exits('canvases'),
    ])
  }
  table(['Target', 'Editable', '3D entry', 'Initial KiB', 'Initial JS KiB', '3D extra KiB', 'Total KiB'], timings)
  table(['Target', 'Gesture', 'p50', 'p95', 'Max', '>16.7 / all', '>33.3', 'Updates', 'Task ms'], interactions)
  table(['Target', 'Idle 2D', 'Idle 3D', 'Idle after', 'Clears 3D', 'Clears after', 'Heap MiB', 'Nodes', 'Listeners', 'Canvases'], resources)
}
