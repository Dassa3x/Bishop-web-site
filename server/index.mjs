import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { createWebsiteApi } from './api.mjs'

const root = resolve('dist')
const uploads = resolve(process.env.BISHOP_UPLOAD_DIR || 'data/uploads')
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
}

async function servePage(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const url = new URL(request.url, 'http://localhost')
  const path = decodeURIComponent(url.pathname)
  const isUpload = /^\/uploads\/[a-f0-9]{36}\.(?:jpg|png|webp)$/.test(path)
  const isAsset = /^\/(?:assets|brand|hero|catalog)\//.test(path) || path === '/manifest.webmanifest'
  const file = isUpload ? resolve(uploads, path.slice('/uploads/'.length)) : isAsset ? resolve(root, '.' + path) : resolve(root, 'index.html')
  if ((isUpload ? !file.startsWith(uploads + sep) : !file.startsWith(root + sep)) || ((isAsset || isUpload) && !mime[extname(file)])) {
    response.writeHead(404).end()
    return
  }
  const info = await stat(file).catch(() => null)
  if (!info?.isFile()) {
    response.writeHead(isAsset ? 404 : 503).end()
    return
  }
  response.writeHead(200, {
    'Content-Type': mime[extname(file)],
    'Content-Length': info.size,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  if (request.method === 'HEAD') response.end()
  else createReadStream(file).on('error', () => response.destroy()).pipe(response)
}

const api = createWebsiteApi()
const server = createServer((request, response) => {
  api.middleware(request, response, () => {
    servePage(request, response).catch(() => {
      if (!response.headersSent) response.writeHead(400).end()
      else response.destroy()
    })
  })
})
server.requestTimeout = 15_000
server.headersTimeout = 10_000
server.listen(Number(process.env.BISHOP_PORT || process.env.PORT || 4174), process.env.BISHOP_HOST || '127.0.0.1', () => {
  console.log('Bishop Technologies website listening on port ' + server.address().port)
})
server.on('close', api.close)
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => server.close())
