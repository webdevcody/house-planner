import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const client = new URL('../.output/local/client/', import.meta.url)
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
}

export async function serveAsset(path, reply) {
  const name = path === '/' ? 'index.html' : path.slice(1)
  if (!/^\/(?:assets\/[\w-]+\.(?:js|css|woff2)|icons\/[\w-]+\.svg|LICENSES\.txt)?$/.test(path))
    return reply(404, { error: 'Not found.' })
  try {
    const body = await readFile(new URL(name, client))
    reply(200, body, types[extname(name)])
  } catch {
    reply(404, { error: 'Asset unavailable. Run npm run build:local.' })
  }
}

// Authorize only the exact bootstrap from the prerendered, data-free Start shell.
export function scriptSources(html) {
  const hashes = []
  for (const [, script] of html.matchAll(/<script\b[^>]*>([\s\S]+?)<\/script>/g))
    hashes.push(`'sha256-${createHash('sha256').update(script).digest('base64')}'`)
  return hashes.join(' ')
}
