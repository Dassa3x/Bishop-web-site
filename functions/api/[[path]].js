import { createWebsiteApiHandler } from '../_lib/website-api.js'

// Catch-all for /api/* on Cloudflare Pages. Catalog reads and staff product
// management run against Supabase Postgres; tracking can proxy to the legacy
// Node upstream through BISHOP_TRACKING_UPSTREAM_URL without affecting the Store.
export async function onRequest(context) {
  const handler = createWebsiteApiHandler(context.env)
  return handler(context.request)
}
