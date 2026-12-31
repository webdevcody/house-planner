import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { chromium } from 'playwright-core'

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
}
const prefix = '/house-planner/'
const files = new Map()
for (const name of await readdir('dist', { recursive: true })) {
  if (name === 'icons' || name === 'assets') continue
  assert.match(
    name,
    /^(index\.html|assets\/[\w-]+\.(css|js|woff2)|LICENSES\.txt|icons\/[\w-]+\.svg)$/,
  )
  assert.ok(!['server.js', 'codex.js'].includes(name), `Local-only asset: ${name}`)
  const body = await readFile(`dist/${name}`)
  if (name.endsWith('.js'))
    assert.doesNotMatch(body.toString(), /node:child_process|--output-last-message|\/api\/proposal/)
  files.set(prefix + name, body)
}
assert.ok(files.has(prefix + 'LICENSES.txt'))
const site = createServer((req, res) => {
  const pathname = req.url.split('?')[0]
  const path = pathname === prefix ? prefix + 'index.html' : pathname
  if (req.method !== 'GET' || !files.has(path)) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': types[extname(path)] })
  res.end(files.get(path))
})

let browser
try {
  await new Promise((resolve) => site.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${site.address().port}${prefix}`
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage()
  page.setDefaultTimeout(7000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('requestfailed', (request) => errors.push(request.url()))
  page.on('response', (response) => {
    if (!response.ok() || !response.url().startsWith(url)) errors.push(response.url())
  })
  const click = (selector) => page.locator(selector).click()
  const response = await page.goto(url)
  assert.equal(response.status(), 200)
  assert.deepEqual(errors, [])
  assert.equal(
    await page.locator('link[rel="icon"]').evaluate((el) => el.href),
    url + 'icons/house.svg',
  )
  await click('#toggle')
  await page.getByRole('heading', { name: 'Assistant runs locally' }).waitFor()
  assert.equal(await page.isVisible('#composer'), false)
  await click('#cancel')
  await page.getByText('Living room', { exact: true }).click()
  await page.fill('#name', 'Studio')
  await click('#inspector .primary')
  await page.reload()
  await page.getByText('Studio', { exact: true }).waitFor()
  const explicit = await page.goto(url + 'index.html?from=bookmark#plan')
  assert.equal(explicit.status(), 200)
  await page.getByText('Studio', { exact: true }).waitFor()
  assert.equal(page.url(), url + '?from=bookmark#plan')
  assert.equal(await page.isVisible('#composer'), false)
  console.log('PASS explicit Pages index opens the saved plan and preserves search and hash')
  await click('#walk')
  await page.waitForSelector('#scene canvas')
  await page.waitForSelector('#mapBody rect.current')
  assert.match(await page.textContent('#stats'), /Studio/)
  await page.keyboard.down('w')
  await page.waitForFunction(() => document.querySelector('#stats').textContent.includes('Kitchen'))
  await page.keyboard.up('w')
  await click('#plan')
  await page.waitForSelector('#drawing')
  assert.equal(await page.isVisible('#minimap'), false)
  await page.setViewportSize({ width: 390, height: 755 })
  await click('#toggle')
  await page.getByRole('link', { name: 'Local setup instructions' }).waitFor()
  await click('#cancel')
  assert.equal(await page.isVisible('#dialog'), false)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  assert.deepEqual(errors, [])
  console.log(
    'PASS Pages subpath, local-only Assistant, editing, reload, 3D walkthrough and minimap',
  )
} finally {
  await browser?.close()
  site.close()
}
