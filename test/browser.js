import { checkDelayedEdits, checkBlankHistory } from './transitions.js'
import { checkRecovery } from './recovery.js'
import assert from 'node:assert/strict'
import { chmod, copyFile, mkdtemp, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { planner } from '../server.js'

const folder = await mkdtemp(join(tmpdir(), 'house-ui-'))
const app = planner()
let browser
try {
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1360, height: 850 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (!r.ok() && !r.url().endsWith('/api/proposal')) errors.push(r.url())
  })
  page.setDefaultTimeout(7000)
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
  // Use a closed PATH, so a failed fixture install can never invoke a paid session.
  process.env.PATH = folder
  await symlink(process.execPath, join(folder, 'node'))
  await page.addInitScript(() => {
    window.cspErrors = []
    document.addEventListener('securitypolicyviolation', (event) => {
      window.cspErrors.push(event.violatedDirective)
    })
  })
  const shell = await page.goto(`http://127.0.0.1:${app.address().port}`)
  const policy = shell.headers()['content-security-policy']
  const scripts = policy.split(';').find((part) => part.trim().startsWith('script-src'))
  assert.match(scripts, /'self' 'sha256-/)
  assert.doesNotMatch(scripts, /unsafe-inline|unsafe-eval/)
  await page.waitForSelector('#drawing [data-room]')
  assert.deepEqual(await page.evaluate(() => window.cspErrors), [])
  assert.equal(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').some(({ name }) => name.includes('WalkView-')),
    ),
    false,
  )
  console.log('PASS restricted CSP and deferred 3D download')
  const click = (s) => page.locator(s).click()
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('house-planner:v1')))
  const mapPose = () =>
    page.locator('#mapMarker').evaluate((marker) => {
      const body = document.querySelector('#mapBody')
      // Map back through the painted SVG, not the app's projection helper.
      const pose = body.getCTM().inverse().multiply(marker.getCTM())
      return {
        x: pose.e,
        y: pose.f,
        heading: (Math.atan2(pose.b, pose.a) * 180) / Math.PI,
        rooms: body.querySelectorAll('rect').length,
        current: body.querySelector('rect.current').getAttribute('x'),
        stairs: Boolean(body.querySelector('.steps')),
        label: document.querySelector('#stats').textContent,
      }
    })
  assert.equal(await page.isVisible('#minimap'), false)
  const send = async (prompt) => {
    await page.fill('textarea', prompt)
    await click('#send')
    assert.equal(await page.textContent('blockquote'), prompt)
    await click('#confirm')
  }
  const preview = async (prompt) => {
    await send(prompt)
    await page.waitForSelector('#apply')
  }
  await send('Add a second story')
  await page.getByText(/Codex CLI not found/).waitFor()
  assert.equal(await page.inputValue('textarea'), 'Add a second story')
  assert.equal(await saved(), null)
  console.log('PASS missing CLI retains request and plan')
  await copyFile(new URL('./codex.mjs', import.meta.url), join(folder, 'codex'))
  await chmod(join(folder, 'codex'), 0o700)
  for (const prompt of ['invalid', 'unsupported', 'signed out', 'clarify']) {
    await send(prompt)
    await page.waitForFunction(() => !document.querySelector('textarea').disabled)
    assert.equal(await saved(), null)
    assert.equal(await page.locator('#apply').count(), 0)
  }
  await preview('Add a second story')
  assert.equal(await page.textContent('#floor'), 'Floor 2')
  await click('#revise')
  assert.equal(await page.inputValue('textarea'), 'Add a second story')
  await preview('Add a second story')
  await click('#discard')
  assert.equal(await page.textContent('#floor'), 'Floor 1')
  assert.equal(await saved(), null)
  console.log('PASS failed, clarified, revised and discarded edits leave no changes')
  await checkDelayedEdits(page, send, saved)
  let release
  const hold = new Promise((resolve) => {
    release = resolve
  })
  await page.route(
    '**/api/proposal',
    async (route) => {
      const response = await route.fetch()
      await hold
      await route.fulfill({ response })
    },
    { times: 1 },
  )
  await send('Add a second story')
  await click('#floor')
  await click('#addFloor')
  release()
  await page.getByText(/The plan changed/).waitFor()
  assert.equal(await page.locator('#apply').count(), 0)
  assert.ok((await saved()).stairs)
  await click('#undo')
  console.log('PASS stale reply after concurrent edit cannot replace newer plan')
  await preview('Office')
  await click('#apply')
  const office = await saved()
  assert.equal(office.rooms[2].name, 'Office')
  await click('#undo')
  assert.equal((await saved()).rooms.length, 2)
  await click('#redo')
  await preview('Garage')
  await click('#apply')
  const base = await saved()
  assert.equal(base.rooms[3].name, 'Garage')
  assert.equal(base.doors.length, 4)
  await click('#undo')
  assert.deepEqual(await saved(), office)
  await click('#redo')
  const traverse = async (key, name) => {
    await page.keyboard.down(key)
    try {
      await page.waitForFunction(
        (room) => document.querySelector('#stats').textContent.includes(room),
        name,
      )
    } finally {
      await page.keyboard.up(key)
    }
  }
  await click('#walk')
  await page.waitForSelector('#mapBody rect.current')
  const entry = await mapPose()
  assert.equal(entry.rooms, 4)
  assert.equal(entry.stairs, false)
  assert.ok(Math.abs(entry.x - 9) < 0.01 && Math.abs(entry.y - 6) < 0.01)
  assert.ok(Math.abs(Math.abs(entry.heading) - 180) < 0.01)
  await traverse('d', 'Office')
  const officePose = await mapPose()
  assert.ok(officePose.x < 0 && Math.abs(officePose.y - 6) < 0.01)
  assert.equal(officePose.current, '-10')
  await click('#plan')
  assert.equal(await page.isVisible('#minimap'), false)
  assert.ok((await page.textContent('#context')).includes('Office'))
  await page.locator('text=Kitchen').first().click()
  await click('#walk')
  await traverse('a', 'Garage')
  await click('#plan')
  assert.ok((await page.textContent('#context')).includes('Garage'))
  console.log('PASS 3D access to office and garage via connecting doors')
  await preview('Make this two stories')
  assert.deepEqual(await saved(), base)
  await click('#apply')
  const upstairs = await saved()
  assert.deepEqual(upstairs.rooms.slice(0, 4), base.rooms)
  assert.deepEqual(upstairs.doors, base.doors)
  assert.equal(upstairs.rooms[4].floor, 2)
  console.log('PASS office, attached garage, second story preserve existing geometry')
  await click('#walk')
  await page.waitForSelector('#stairs')
  const upper = await mapPose()
  assert.equal(upper.label, 'Floor 2 · Bedroom')
  assert.equal(upper.rooms, 1)
  assert.ok(upper.stairs)
  assert.ok(Math.abs(upper.heading + 69) < 1)
  assert.equal(await page.isVisible('#drawing'), false)
  assert.ok(
    await page
      .locator('#scene canvas')
      .evaluate((e) => e.getBoundingClientRect().top < innerHeight),
  )
  await click('#stairs')
  assert.equal(await page.textContent('#floor'), 'Floor 1')
  await page.waitForSelector('#stairs')
  const down = await mapPose()
  assert.equal(down.label, 'Floor 1 · Living room')
  assert.equal(down.rooms, 4)
  assert.ok(down.stairs)
  assert.ok(Math.abs(down.x - 9) < 0.01 && Math.abs(down.y - 6) < 0.01)
  await page.mouse.move(400, 330)
  await page.mouse.down()
  await page.mouse.move(714, 375)
  await page.mouse.up()
  // From a south-facing start a quarter-turn to the right points west.
  await page.waitForFunction(() => document.querySelector('#mapMarker').getCTM().b < 0)
  const turned = await mapPose()
  assert.ok(Math.abs(turned.heading + 90) < 1)
  assert.ok(Math.abs(down.x - turned.x) < 0.01 && Math.abs(down.y - turned.y) < 0.01)
  await click('#stairs')
  assert.equal(await page.textContent('#floor'), 'Floor 2')
  await page.waitForSelector('#stairs')
  assert.equal((await mapPose()).rooms, 1)
  await click('#stairs')
  await page.keyboard.down('w')
  await page.waitForFunction(() => document.querySelector('#stats').textContent.includes('Kitchen'))
  await page.keyboard.up('w')
  assert.ok((await mapPose()).y > 12)
  await click('#lookHome')
  await page.waitForFunction(() => {
    const frame = document.querySelector('#mapBody').getCTM()
    return (
      Math.abs(frame.inverse().multiply(document.querySelector('#mapMarker').getCTM()).f - 17) <
      0.01
    )
  })
  console.log('PASS minimap live position, turns, room highlight, stairs and recenter')
  await click('#plan')
  assert.ok((await page.textContent('#context')).includes('Kitchen'))
  await click('#undo')
  assert.deepEqual(await saved(), base)
  await click('#redo')
  await page.reload()
  assert.deepEqual(await saved(), upstairs)
  console.log('PASS visible 3D, stairs both ways, walk through door, undo, redo and reload')
  await click('#walk')
  await page.waitForSelector('#stairs')
  await preview('Remove Floor 2')
  assert.equal((await mapPose()).stairs, false)
  await click('#apply')
  await click('#cancel')
  assert.deepEqual(await saved(), upstairs)
  await click('#apply')
  await click('#confirm')
  assert.deepEqual(await saved(), base)
  await click('#undo')
  assert.deepEqual(await saved(), upstairs)
  await page.waitForSelector('#stairs')
  assert.equal((await mapPose()).stairs, true)
  await click('#plan')
  console.log('PASS destructive floor removal requires confirmation and can be undone')
  await click('#files')
  await click('#sample')
  await page.locator('text=Living room').first().click()
  await page.fill('#depth', '13')
  await click('#inspector .primary')
  const resized = await saved()
  assert.equal(resized.rooms[0].h, 13)
  assert.equal(resized.rooms[1].h, 9)
  assert.equal(resized.doors[0].line, 13)
  await click('#floor')
  await click('#addFloor')
  assert.equal((await saved()).rooms[2].h, 13)
  await click('#floor')
  await click('#removeFloor')
  await click('#confirm')
  assert.deepEqual(await saved(), resized)
  await click('#files')
  await click('#new')
  await page.mouse.move(300, 300)
  await page.mouse.down()
  await page.mouse.move(570, 530)
  await page.mouse.up()
  await page.fill('#name', 'Study')
  await click('#inspector .primary')
  assert.equal((await saved()).rooms[0].name, 'Study')
  await click('[data-tool="door"]')
  const pos = await page.locator('[data-room] rect').first().boundingBox()
  await page.mouse.click(pos.x + pos.width / 2, pos.y)
  assert.equal((await saved()).doors.length, 1)
  await click('[data-tool="select"]')
  await page.mouse.click(pos.x + pos.width / 2, pos.y)
  await click('#confirm')
  assert.equal((await saved()).doors.length, 0)
  await click('#plus')
  await click('#minus')
  await click('#fit')
  await click('#toggle')
  assert.equal(await page.isVisible('aside'), false)
  await page.setViewportSize({ width: 390, height: 755 })
  await click('#toggle')
  await click('#collapse')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  await click('#walk')
  await page.waitForSelector('#mapBody rect.current')
  assert.equal((await mapPose()).label, 'Floor 1 · Study')
  const map = await page.locator('#location').boundingBox()
  const controls = await page.locator('#walkBar').boundingBox()
  assert.ok(map.x >= 0 && map.x + map.width <= 390 && map.y + map.height < controls.y)
  assert.ok(
    await page.evaluate(() => {
      const rect = document.querySelector('#minimap').getBoundingClientRect()
      return document.elementFromPoint(rect.x + 5, rect.y + 5).matches('#scene canvas')
    }),
  )
  await click('#plan')
  assert.equal(await page.isVisible('#minimap'), false)
  console.log('PASS updated map after preview and undo, narrow viewport and pointer routing')
  await page.setViewportSize({ width: 1360, height: 850 })
  await checkBlankHistory(page)
  await checkRecovery(page)
  assert.deepEqual(errors, [])
  console.log('PASS manual resize, floor add/remove, draw, rename, door, zoom and narrow layout')
} finally {
  await browser?.close()
  app.close()
  await rm(folder, { recursive: true, force: true })
}
