import { createWebsiteApiHandler } from '../functions/_lib/website-api.js'

/**
 * Adapts the Cloudflare Pages Functions handler to Node's http middleware so
 * `npm run dev` and `npm run preview` exercise exactly the same /api code when
 * Supabase is configured. Local development without Supabase keeps using the
 * legacy SQLite adapter in server/api.mjs.
 */
export function createCloudApiMiddleware(env) {
  const handler = createWebsiteApiHandler(env)
  return async function cloudApiMiddleware(request, response, next) {
    if (!request.url?.startsWith('/api/')) return next()
    try {
      const host = request.headers.host || 'localhost'
      const url = new URL(request.url, 'http://' + host)
      const headers = new Headers()
      for (const [key, value] of Object.entries(request.headers)) {
        if (value === undefined) continue
        if (['host', 'connection', 'content-length', 'transfer-encoding'].includes(key)) continue
        headers.set(key, Array.isArray(value) ? value.join(', ') : String(value))
      }
      // The Cloudflare runtime supplies cf-connecting-ip itself. Locally, bind
      // the rate-limit source to the actual Node peer rather than trusting a
      // client-supplied forwarded-IP header.
      if (request.socket?.remoteAddress) headers.set('cf-connecting-ip', request.socket.remoteAddress)
      let body
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        const chunks = []
        for await (const chunk of request) chunks.push(chunk)
        if (chunks.length) body = Buffer.concat(chunks)
      }
      const webRequest = new Request(url, { method: request.method, headers, body })
      const result = await handler(webRequest)
      const outHeaders = {}
      result.headers.forEach((value, key) => {
        outHeaders[key] = value
      })
      response.writeHead(result.status, outHeaders)
      response.end(Buffer.from(await result.arrayBuffer()))
    } catch (error) {
      if (response.headersSent || response.destroyed) return
      console.error('Cloud API middleware error:', error)
      response.writeHead(500, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      response.end(JSON.stringify({ error: 'The server could not complete your request.' }))
    }
  }
}
