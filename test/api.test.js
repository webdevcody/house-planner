import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { copyFile, mkdtemp, chmod, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { planner } from '../server.js'
import { ask } from '../server/codex.js'
import { sample } from '../src/plan/plans.js'
import { request } from 'node:http'

const app = planner(),
  folder = await mkdtemp(join(tmpdir(), 'fake-cli-'))
let origin
before(async () => {
  await copyFile(new URL('./codex.mjs', import.meta.url), join(folder, 'codex'))
  await chmod(join(folder, 'codex'), 0o700)
  await symlink(process.execPath, join(folder, 'node'))
  process.env.PATH = folder
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
  origin = 'http://127.0.0.1:' + app.address().port
})
after(async () => {
  app.close()
  await rm(folder, { recursive: true, force: true })
})
const payload = (prompt) => ({ plan: sample(), floor: 1, selected: null, prompt })
const post = (prompt, headers = {}) =>
  fetch(origin + '/api/proposal', {
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      'x-house-planner': '1',
      ...headers,
    },
    body: JSON.stringify(payload(prompt)),
  })
test('guards the loopback-only endpoint', async () => {
  assert.equal((await post('add story', { origin: 'https://example.com' })).status, 403)
  assert.equal((await post('add story', { 'x-house-planner': '' })).status, 403)
  assert.equal((await post('add story', { 'content-type': 'text/plain' })).status, 403)
  assert.equal((await post('')).status, 400)
  assert.equal((await post('x'.repeat(50000))).status, 413)
  assert.equal(
    await new Promise((resolve) =>
      request(origin, { headers: { host: 'example.com' } }, (r) => resolve(r.statusCode)).end(),
    ),
    403,
  )
})
test('CLI receives only data on stdin and produces validated previews', async () => {
  const result = await post('add second story; $(echo hi)')
  assert.equal(result.status, 200)
  assert.equal((await result.json()).actions[0].kind, 'addStory')
  for (const prompt of ['invalid', 'unsupported', 'signed out'])
    assert.equal((await post(prompt)).status, 422)
  assert.deepEqual((await (await post('clarify')).json()).actions, [])
})
test('timeout and missing CLI yield actionable errors', async () => {
  await assert.rejects(ask(payload('timeout'), 100), /timed out/)
  const saved = process.env.PATH
  process.env.PATH = join(folder, 'empty')
  try {
    assert.match((await (await post('add story')).json()).error, /not found/)
  } finally {
    process.env.PATH = saved
  }
})

test('does not serve server files or arbitrary paths', async () => {
  for (const path of [
    '/server.js',
    '/server/codex.js',
    '/.output/local/server/server.js',
    '/package.json',
    '/src/routes/index.jsx',
    '/assets/..%2Fserver.js',
  ]) {
    assert.equal((await fetch(origin + path)).status, 404)
  }
})
