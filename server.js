import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { ask, checkRequest } from './codex.js'

const assets = new Map([
  ['/', ['web/index.html', 'text/html']],
  ['/app.css', ['web/app.css', 'text/css']],
  [
    '/manrope.woff2',
    [
      'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
      'font/woff2',
    ],
  ],
  ...['app', 'model', 'walk', 'drawing', 'minimap'].map((s) => [
    `/${s}.js`,
    [`web/${s}.js`, 'text/javascript'],
  ]),
  ...['three.module', 'three.core'].map((s) => [
    `/${s}.js`,
    [`node_modules/three/build/${s}.js`, 'text/javascript'],
  ]),
])

export function planner() {
  let busy = false
  return createServer({ requestTimeout: 15000 }, async (req, res) => {
    const host = `127.0.0.1:${req.socket.localPort}`
    const reply = (status, content, type = 'application/json') => {
      res.writeHead(status, {
        'Content-Type': type,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
        'Content-Security-Policy':
          "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Referrer-Policy': 'no-referrer',
      })
      res.end(type === 'application/json' ? JSON.stringify(content) : content)
    }
    const fail = (status, error) => reply(status, { error })
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== `http://${host}`)
    )
      return fail(403, 'Local requests only.')
    if (req.method === 'GET') {
      let asset = assets.get(req.url)
      if (/^\/icons\/[a-z0-9-]+\.svg$/.test(req.url))
        asset = [`node_modules/lucide-static${req.url}`, 'image/svg+xml']
      if (!asset) return fail(404, 'Not found.')
      try {
        reply(200, await readFile(new URL(asset[0], import.meta.url)), asset[1])
      } catch {
        fail(404, 'Asset unavailable. Run npm ci.')
      }
      return
    }
    if (req.method !== 'POST' || req.url !== '/api/proposal')
      return fail(405, 'Unsupported request.')
    if (
      req.headers.origin !== `http://${host}` ||
      req.headers['content-type'] !== 'application/json' ||
      req.headers['x-house-planner'] !== '1'
    )
      return fail(403, 'Use the local planner.')
    if (!(Number(req.headers['content-length']) <= 49152)) return fail(413, 'Request too large.')
    let request
    try {
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) body += chunk
      request = JSON.parse(body)
      checkRequest(request)
    } catch {
      return fail(400, 'Invalid plan or request.')
    }
    if (busy) return fail(429, 'Another request is in progress.')
    busy = true
    try {
      reply(200, await ask(request))
    } catch (error) {
      fail(422, error.code ? 'Check the local Codex installation.' : error.message)
    } finally {
      busy = false
    }
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = planner()
  server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => {
    console.log(`House Planner: http://127.0.0.1:${server.address().port}`)
  })
}
