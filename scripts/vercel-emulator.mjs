// A small local stand-in for Vercel that EXECUTES this repository's vercel.json: it serves ./dist and applies the
// `routes` in order (header routes with `continue`, the `/api/*` proxy with its request-header transform, the
// filesystem handler and the SPA fallback). It exists so the routing and secret handling can be tested end to end
// (e2e/production-routing.spec.ts). It is NOT Vercel: only a real deployment (M9) proves Vercel's behaviour.
//
// Environment: PORT (5175), API_ORIGIN (required), ORIGIN_SHARED_SECRET (required), DIST (./dist).
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, request as httpRequest } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
const dist = resolve(process.env.DIST ?? 'dist')
const port = Number(process.env.PORT ?? 5175)
for (const name of ['API_ORIGIN', 'ORIGIN_SHARED_SECRET']) {
  if (!process.env[name]) {
    console.error(`${name} is required`)
    process.exit(1)
  }
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain' }
const HOP = new Set(['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'upgrade', 'te', 'trailer'])
const expand = (text) => text.replace(/\$([A-Z_][A-Z0-9_]*)/g, (_, name) => process.env[name] ?? '')

function serveFile(res, file, pending) {
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', ...pending })
  createReadStream(file).pipe(res)
}

function inDist(pathname) {
  const file = normalize(join(dist, decodeURIComponent(pathname)))
  return file.startsWith(dist) && existsSync(file) && statSync(file).isFile() ? file : null
}

function proxy(req, res, destination, route, pending) {
  const target = new URL(destination)
  const headers = {}
  for (const [name, value] of Object.entries(req.headers)) if (!HOP.has(name)) headers[name] = value
  headers.host = target.host
  // The transform OVERWRITES whatever the browser sent, exactly like Vercel's `set`.
  for (const transform of route.transforms ?? []) if (transform.type === 'request.headers' && transform.op === 'set') headers[transform.target.key.toLowerCase()] = expand(transform.args)
  const upstream = httpRequest({ hostname: target.hostname, port: target.port, path: target.pathname + target.search, method: req.method, headers }, (up) => {
    const out = { ...pending }
    for (const [name, value] of Object.entries(up.headers)) if (!HOP.has(name)) out[name] = value
    res.writeHead(up.statusCode ?? 502, out)
    up.pipe(res)
  })
  upstream.on('error', () => {
    res.writeHead(502, { 'content-type': 'text/plain' })
    res.end('Bad gateway')
  })
  req.pipe(upstream)
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const pending = {}
  for (const route of config.routes) {
    if (route.handle === 'filesystem') {
      const file = inDist(url.pathname)
      if (file) return serveFile(res, file, pending)
      continue
    }
    const match = new RegExp(`^${route.src}$`).exec(url.pathname)
    if (!match) continue
    Object.assign(pending, route.headers ?? {})
    if (route.continue) continue
    const destination = expand(route.dest).replace(/\$(\d)/g, (_, i) => match[Number(i)] ?? '')
    if (/^https?:\/\//.test(destination)) return proxy(req, res, destination + url.search, route, pending)
    const file = inDist(destination)
    if (file) return serveFile(res, file, pending)
  }
  res.writeHead(404, { 'content-type': 'text/plain' })
  res.end('Not found')
}).listen(port, () => console.log(`vercel.json emulator on http://localhost:${port}`))
