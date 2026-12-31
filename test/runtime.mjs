import assert from 'node:assert/strict'
import { mkdtemp, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const viewport = { width: 1360, height: 850 }
const trials = Number(process.env.TRIALS || 5)
assert.ok(Number.isSafeInteger(trials) && trials > 0)
const targets = process.argv.slice(2)
if (!targets.length) targets.push('.')

function largePlan() {
  const rooms = []
  const doors = []
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * 18
      const y = row * 12
      const name = col === 0 && row < 2 ? ['Living room', 'Kitchen'][row] : `Bedroom ${rooms.length}`
      rooms.push({ id: `r${rooms.length}`, name, floor: 1, x, y, w: 18, h: 12 })
      if (row) doors.push({ floor: 1, axis: 'x', line: y, start: x + 7, width: 4 })
      if (col) doors.push({ floor: 1, axis: 'y', line: x, start: y + 4, width: 4 })
    }
  }
  return { version: 1, rooms, doors, stairs: null }
}

function instrument(plan) {
  if (plan) localStorage.setItem('house-planner:v1', JSON.stringify(plan))
  const $ = (s) => document.querySelector(s)
  const bench = (window.bench = { clears: 0 })
  // A visible canvas alone can precede Three's first frame, especially with lazy imports.
  const clear = WebGL2RenderingContext.prototype.clear
  WebGL2RenderingContext.prototype.clear = function (...args) {
    bench.clears++
    return clear.apply(this, args)
  }
  requestAnimationFrame(function ready() {
    if ($('#drawing [data-room]')?.getBoundingClientRect().width) {
      $('[data-tool="room"]').click()
      if ($('#drawing').dataset.mode === 'room') {
        bench.editable = performance.now()
        return
      }
    }
    requestAnimationFrame(ready)
  })
  document.addEventListener('click', (event) => {
    if (!event.target.closest('#walk')) return
    const start = performance.now(), previous = bench.clears
    requestAnimationFrame(function scene() {
      if (bench.clears > previous && $('#mapBody rect.current') && $('#scene canvas')?.clientWidth)
        bench.entry = performance.now() - start
      else requestAnimationFrame(scene)
    })
  }, { capture: true })

  bench.begin = (kind) => {
    const state = {
      drag: () => $('#draft')?.textContent,
      pan: () => $('[data-room]').parentNode.getAttribute('transform'),
      zoom: () => $('#percent').textContent,
      walk: () => $('#mapMarker').getAttribute('transform'),
    }[kind]
    let last, previous = state(), changes = 0
    const intervals = []
    const tick = (t) => {
      if (last !== undefined) intervals.push(+(t - last).toFixed(2))
      last = t
      const current = state()
      if (current !== previous) changes++
      previous = current
      bench.frame = requestAnimationFrame(tick)
    }
    bench.end = () => new Promise((resolve) => requestAnimationFrame(() => {
      cancelAnimationFrame(bench.frame)
      resolve({ intervals, changes })
    }))
    return new Promise((resolve) => requestAnimationFrame((t) => { tick(t); resolve() }))
  }
}

function loading() {
  const resources = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
  const sum = (key, items = resources) => items.reduce((n, r) => n + r[key], 0)
  return {
    requests: resources.length,
    transferred: sum('transferSize'),
    bodies: sum('encodedBodySize'),
    js: sum('decodedBodySize', resources.filter((r) => r.name.endsWith('.js'))),
  }
}

async function measure(page, url, plan) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (r) => {
    if (!r.ok() || r.request().method() !== 'GET') errors.push(`${r.status()} ${r.url()}`)
  })
  page.setDefaultTimeout(10000)
  await page.addInitScript(instrument, plan)
  await page.goto(url)
  await page.waitForFunction(() => window.bench.editable)
  const editable = await page.evaluate(() => window.bench.editable)
  const rooms = plan?.rooms.length ?? 2
  assert.equal(await page.locator('#drawing [data-room]').count(), rooms)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const metrics = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics')
    return Object.fromEntries(metrics.map(({ name, value }) => [name, value]))
  }
  const idle = async () => {
    const clears = await page.evaluate(() => window.bench.clears)
    const a = await metrics()
    await page.waitForTimeout(500)
    const b = await metrics()
    return {
      ms: (b.Timestamp - a.Timestamp) * 1000,
      taskMs: (b.TaskDuration - a.TaskDuration) * 1000,
      clears: await page.evaluate(() => window.bench.clears) - clears,
    }
  }
  const resources = async () => {
    await cdp.send('HeapProfiler.collectGarbage')
    const { JSHeapUsedSize, Nodes, JSEventListeners } = await metrics()
    return { JSHeapUsedSize, Nodes, JSEventListeners, canvases: await page.locator('canvas').count() }
  }
  const idle2D = await idle()
  const startup = await page.evaluate(loading)
  const frames = {}
  async function record(kind, action) {
    const start = await metrics()
    await page.evaluate((kind) => window.bench.begin(kind), kind)
    await action()
    const sample = await page.evaluate(() => window.bench.end())
    sample.taskMs = ((await metrics()).TaskDuration - start.TaskDuration) * 1000
    assert.ok(sample.intervals.length >= 30 && sample.changes >= 15,
      `${kind}: ${sample.intervals.length} frame intervals, ${sample.changes} visible updates`)
    frames[kind] = sample
  }
  const board = await page.locator('#drawing').boundingBox()
  const right = await page.locator('[data-room] > rect:first-child').evaluateAll((nodes) =>
    Math.max(...nodes.map((node) => node.getBoundingClientRect().right)))
  const x = board.x + board.width / 2
  const y = board.y + board.height / 2
  await page.mouse.move(right + 6, y - 95)
  await page.mouse.down()
  await record('drag', () => page.mouse.move(board.x + board.width - 25, y + 95, { steps: 90 }))
  await page.mouse.up()
  await page.waitForFunction((count) =>
    JSON.parse(localStorage.getItem('house-planner:v1'))?.rooms.length === count + 1, rooms)
  await page.click('#undo')
  await page.waitForFunction((count) => document.querySelectorAll('[data-room]').length === count, rooms)
  await page.click('[data-tool="pan"]')
  await page.mouse.move(x, y)
  const first = page.locator('[data-room] rect').first()
  const start = await first.boundingBox()
  await page.mouse.down()
  await record('pan', () => page.mouse.move(x + 160, y + 90, { steps: 90 }))
  await page.mouse.up()
  assert.ok((await first.boundingBox()).x - start.x > 150)
  await page.click('#fit')
  await page.mouse.move(x, y)
  await record('zoom', async () => {
    for (let i = 0; i < 64; i++) await page.mouse.wheel(0, i % 8 < 4 ? -50 : 50)
  })
  assert.ok((await first.boundingBox()).width < start.width * 0.9)
  await page.click('#fit')
  const beforeWalk = await page.evaluate(loading)
  await page.click('#walk')
  await page.waitForFunction(() => window.bench.entry)
  const entry = await page.evaluate(() => window.bench.entry)
  const canvas = page.locator('#scene canvas')
  const gpu = await canvas.evaluate((canvas) => {
    const gl = canvas.getContext('webgl2')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    return { renderer: gl.getParameter(debug.UNMASKED_RENDERER_WEBGL), width: canvas.width, height: canvas.height }
  })
  assert.match(await page.textContent('#stats'), /Living room/)
  const idle3D = await idle()
  const afterWalk = await page.evaluate(loading)
  const initial = await canvas.screenshot()
  await page.keyboard.down('w')
  await record('walk', () => page.waitForTimeout(1900))
  await page.keyboard.up('w')
  assert.match(await page.textContent('#stats'), /Kitchen/)
  assert.ok(!initial.equals(await canvas.screenshot()), 'walk must change rendered pixels')
  await page.click('#plan')
  // waitForSelector returns a handle that pins each old SVG across garbage collections.
  const drawing = page.locator('#drawing')
  await drawing.waitFor()
  const firstExit = await resources()
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => { window.bench.entry = null })
    await page.click('#walk')
    await page.waitForFunction(() => window.bench.entry)
    await page.click('#plan')
    await drawing.waitFor()
  }
  const lastExit = await resources()
  const idleExit = await idle()
  assert.equal(idleExit.clears, 0)
  assert.deepEqual(errors, [])
  return { editable, startup, beforeWalk, entry, afterWalk, gpu, frames, idle2D, idle3D, firstExit, lastExit, idleExit }
}

async function run(target, trial, plan) {
  const { planner } = await import(pathToFileURL(resolve(targets[target], 'server.js')))
  const app = planner()
  const path = process.env.PATH
  const empty = await mkdtemp(join(tmpdir(), 'planner-perf-'))
  let browser
  try {
    await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
    browser = await chromium.launch({
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
      headless: false,
    })
    // Keep the local CLI unreachable even if the browser accidentally submits a prompt.
    process.env.PATH = empty
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
    const data = await measure(page, `http://127.0.0.1:${app.address().port}/`, plan)
    const result = { target, trial, fixture: plan ? 'large' : 'sample', viewport, chrome: browser.version(), ...data }
    console.log(JSON.stringify(result))
  } finally {
    process.env.PATH = path
    app.close()
    await browser?.close()
    await rmdir(empty)
  }
}

for (let trial = 1; trial <= trials; trial++) {
  for (const plan of [null, largePlan()]) {
    const order = [...targets.keys()]
    if (trial % 2 === 0) order.reverse()
    for (const target of order) await run(target, trial, plan)
  }
}
