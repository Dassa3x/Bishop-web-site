import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import test from 'node:test'
import { createWebsiteApiHandler } from '../functions/_lib/website-api.js'

const ANON_KEY = 'test-anon-key'
const ADMIN = { token: 'admin-access-token', id: '11111111-1111-4111-8111-111111111111', email: 'admin@example.test', role: 'admin' }
const CUSTOMER = { token: 'customer-access-token', id: '22222222-2222-4222-8222-222222222222', email: 'customer@example.test', role: 'customer' }
const WEBSITE = 'https://bishop.test'
const CATEGORY_ID = '33333333-3333-4333-8333-333333333333'

const usersByToken = new Map([
  [ADMIN.token, ADMIN],
  [CUSTOMER.token, CUSTOMER],
])

function jsonBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    request.on('data', (chunk) => chunks.push(chunk))
    request.on('end', () => {
      if (!chunks.length) return resolve(undefined)
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))) } catch (error) { reject(error) }
    })
    request.on('error', reject)
  })
}

function send(response, status, payload, headers = {}) {
  const body = payload === undefined ? '' : JSON.stringify(payload)
  response.writeHead(status, { 'Content-Type': 'application/json', ...headers })
  response.end(body)
}

/**
 * In-memory Supabase REST/Auth stand-in with the subset of RLS semantics the
 * website relies on: admin-only writes on products, public views returning only
 * published rows, profiles readable by owner/admin. Nothing touches a real project.
 */
async function startFakeSupabase() {
  const state = {
    products: [],
    productImages: [],
    auditLogs: [],
    trackingSources: [],
    failProductReads: false,
  }

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1')
      const path = url.pathname
      const authorization = request.headers.authorization || ''
      const bearer = authorization.replace(/^Bearer\s+/i, '')
      const caller = usersByToken.get(bearer) || null
      const isAnon = bearer === ANON_KEY

      if (path === '/auth/v1/user') {
        if (!caller) return send(response, 401, { message: 'Invalid JWT' })
        return send(response, 200, { id: caller.id, email: caller.email, role: 'authenticated' })
      }

      if (path === '/rest/v1/rpc/public_service_stats') {
        return send(response, 200, { repairsOpen: 1, buildsOpen: 2, doneThisWeek: 3, updatedAt: '2026-12-15T00:00:00Z' })
      }
      if (path === '/rest/v1/rpc/track_repair' || path === '/rest/v1/rpc/track_software_project') {
        state.trackingSources.push(request.headers['x-forwarded-for'] || null)
        const body = await jsonBody(request)
        if (body?.p_code === ('BT-' + 'a1'.repeat(20)).toUpperCase()) {
          return send(response, 200, {
            ref: 'BT-••••••-A1A1A1', kind: 'repair', category: 'other', stage: 'repairing', status: 'repair_in_progress',
            progress: 60, title: 'Test Laptop', model: 'Test Laptop', issue: '',
            startedOn: '2026-12-10', dueOn: null, updatedAt: '2026-12-14T00:00:00Z', completedAt: null,
            latestUpdate: { text: 'Working on it', at: '2026-12-14T00:00:00Z' },
            updates: [{ text: 'Working on it', at: '2026-12-14T00:00:00Z' }],
          })
        }
        return send(response, 200, null)
      }

      if (path === '/rest/v1/public_catalog') {
        if (state.failProductReads) return send(response, 500, { message: 'catalog offline' })
        const rows = state.products
          .filter((p) => p.is_published && !p.is_archived)
          .map((p) => ({
            id: p.id, sku: p.sku, name: p.name, brand: p.brand, category_id: p.category_id,
            category_name: p.category_id === CATEGORY_ID ? 'Computer Accessories' : null,
            department: p.category_id === CATEGORY_ID ? 'computer' : null,
            subcategory: p.subcategory, description: p.description || '', specifications: p.specifications || {},
            selling_price_lkr: p.price_approved ? p.selling_price_lkr : null,
            availability: p.stock_quantity > 0 ? 'in_stock' : p.stock_quantity === 0 ? 'out_of_stock' : p.availability,
            warranty: p.warranty, is_featured: p.is_featured, updated_at: p.updated_at,
          }))
          .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
        return send(response, 200, rows)
      }
      if (path === '/rest/v1/public_product_images') {
        const published = new Set(state.products.filter((p) => p.is_published && !p.is_archived).map((p) => p.id))
        return send(response, 200, state.productImages.filter((i) => i.rights_verified && published.has(i.product_id)))
      }
      if (path === '/rest/v1/public_games' || path === '/rest/v1/public_game_images' || path === '/rest/v1/public_portfolio') {
        return send(response, 200, [])
      }

      if (path === '/rest/v1/profiles') {
        if (!caller) return send(response, 401, { code: '42501', message: 'permission denied for table profiles' })
        const rows = caller.role === 'admin' ? [ADMIN, CUSTOMER] : [caller]
        const idFilter = url.searchParams.get('id')
        const filtered = rows
          .filter((u) => !idFilter || idFilter === `eq.${u.id}`)
          .map((u) => ({ id: u.id, role: u.role }))
        return send(response, 200, filtered)
      }

      if (path === '/rest/v1/products') {
        if (request.method === 'GET') {
          if (isAnon || !caller) return send(response, 401, { code: '42501', message: 'permission denied for table products' })
          if (caller.role !== 'admin') return send(response, 200, []) // RLS hides all rows
          let rows = [...state.products]
          for (const [key, value] of url.searchParams) {
            if (key === 'id' && value.startsWith('eq.')) rows = rows.filter((row) => row.id === value.slice(3))
            if (key === 'sku' && value.startsWith('ilike.')) {
              const needle = value.slice(6).replace(/[%_]/g, '')
              rows = rows.filter((row) => String(row.sku).toLowerCase() === needle.toLowerCase() || String(row.sku).toLowerCase().includes(needle.toLowerCase()))
            }
          }
          return send(response, 200, rows)
        }
        if (request.method === 'POST') {
          if (!caller) return send(response, 401, { code: '42501', message: 'permission denied for table products' })
          if (caller.role !== 'admin') return send(response, 403, { code: '42501', message: 'new row violates row-level security policy for table "products"' })
          const body = await jsonBody(request)
          const input = Array.isArray(body) ? body[0] : body
          if (state.products.some((p) => p.sku === input.sku)) return send(response, 409, { code: '23505', message: 'duplicate key value violates unique constraint "products_sku_key"' })
          const now = new Date().toISOString()
          const row = {
            id: crypto.randomUUID(), created_at: now, updated_at: now,
            brand: null, category_id: null, subcategory: null, description: '', specifications: {},
            selling_price_lkr: null, proposed_price_lkr: null, price_approved: false, stock_quantity: null,
            availability: 'check_availability', warranty: null, is_featured: false, is_published: false,
            is_archived: false, internal_notes: null, ...input,
          }
          state.products.push(row)
          return send(response, 201, [row])
        }
        if (request.method === 'PATCH') {
          if (!caller) return send(response, 401, { code: '42501', message: 'permission denied for table products' })
          if (caller.role !== 'admin') return send(response, 403, { code: '42501', message: 'permission denied for table products' })
          const idFilter = url.searchParams.get('id') || ''
          const id = idFilter.startsWith('eq.') ? idFilter.slice(3) : ''
          const body = await jsonBody(request)
          const updated = []
          for (const row of state.products) {
            if (row.id !== id) continue
            if (body.sku !== undefined && state.products.some((p) => p.id !== id && p.sku === body.sku)) {
              return send(response, 409, { code: '23505', message: 'duplicate key value violates unique constraint "products_sku_key"' })
            }
            Object.assign(row, body, { updated_at: new Date().toISOString() })
            updated.push(row)
          }
          return send(response, 200, updated)
        }
        if (request.method === 'DELETE') {
          if (!caller || caller.role !== 'admin') return send(response, 403, { code: '42501', message: 'permission denied for table products' })
          const idFilter = url.searchParams.get('id') || ''
          const id = idFilter.startsWith('eq.') ? idFilter.slice(3) : ''
          state.products = state.products.filter((p) => p.id !== id)
          return send(response, 200, [])
        }
      }

      if (path === '/rest/v1/admin_activity_logs' && request.method === 'POST') {
        if (!caller || caller.role !== 'admin') return send(response, 403, { code: '42501', message: 'permission denied for table admin_activity_logs' })
        const body = await jsonBody(request)
        const entry = Array.isArray(body) ? body[0] : body
        if (entry.actor_id !== caller.id) return send(response, 403, { code: '42501', message: 'violates row-level security policy' })
        state.auditLogs.push(entry)
        return send(response, 201, [])
      }

      return send(response, 404, { message: `No fake route for ${request.method} ${path}` })
    } catch (error) {
      return send(response, 500, { message: error instanceof Error ? error.message : 'fake server error' })
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  return {
    origin,
    state,
    async close() {
      await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
    },
  }
}

async function startFakeUpstream() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1')
    if (url.pathname === '/api/site') {
      return send(response, 200, {
        tickets: [{ ref: 'BT-LEGACY1', kind: 'repair', category: 'laptop', stage: 'received', completedStages: [], progress: 10, priority: 'normal', assigned: false, startedOn: '2026-12-10', dueOn: null, updatedAt: '2026-12-10T00:00:00Z', completedAt: null, latestUpdate: null, demo: false }],
        products: [], projects: [], demo: false,
      })
    }
    if (url.pathname === '/api/tracking' && request.method === 'GET') {
      return send(response, 200, { ref: 'BT-LEGACY1', kind: 'repair', stage: 'received' })
    }
    return send(response, 404, { error: 'not found' })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  return {
    origin,
    async close() {
      await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
    },
  }
}

async function request(handler, path, { method = 'GET', token, body, headers = {} } = {}) {
  const response = await handler(new Request(WEBSITE + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }))
  const data = await response.json()
  return { status: response.status, data, headers: response.headers }
}

const validProduct = (overrides = {}) => ({
  sku: 'BT-PREVIEW-TEST-001',
  name: 'Preview test product — safe to delete',
  brand: 'Bishop Test',
  category_id: CATEGORY_ID,
  subcategory: 'Keyboards',
  description: 'Automated test draft',
  specifications: { color: 'black' },
  selling_price_lkr: 4500,
  price_approved: true,
  stock_quantity: 3,
  availability: 'in_stock',
  warranty: '6 months',
  is_featured: false,
  ...overrides,
})

test('public catalog, draft isolation, publishing, stock updates and unauthorized writes', async () => {
  const fake = await startFakeSupabase()
  try {
    const handler = createWebsiteApiHandler({ SUPABASE_URL: fake.origin, SUPABASE_ANON_KEY: ANON_KEY })
    const site = async () => (await request(handler, '/api/site')).data

    // Empty public site keeps every existing /api/site field.
    const initial = await site()
    assert.deepEqual(initial.products, [])
    assert.deepEqual(initial.tickets, [])
    assert.deepEqual(initial.projects, [])
    assert.deepEqual(initial.games, [])
    assert.equal(initial.demo, false)
    assert.equal(initial.pulse.repairsOpen, 1)

    // ---- Unauthorized writes are rejected and never mutate the catalog ----
    for (const [method, path, body] of [
      ['POST', '/api/admin/products', validProduct()],
      ['PUT', '/api/admin/products/' + crypto.randomUUID(), { is_published: true, stock_quantity: 99 }],
      ['DELETE', '/api/admin/products/' + crypto.randomUUID(), undefined],
    ]) {
      const anonymous = await request(handler, path, { method, body })
      assert.equal(anonymous.status, 401, `${method} without sign-in must be 401`)
      const forged = await request(handler, path, { method, token: 'forged-token', body })
      assert.equal(forged.status, 401, `${method} with invalid token must be 401`)
      const nonAdmin = await request(handler, path, { method, token: CUSTOMER.token, body })
      assert.equal(nonAdmin.status, 403, `${method} by non-admin must be 403`)
    }
    assert.equal(fake.state.products.length, 0, 'rejected writes must not create rows')

    const crossSite = await request(handler, '/api/admin/products', {
      method: 'POST', token: ADMIN.token, body: validProduct(),
      headers: { Origin: 'https://evil.example' },
    })
    assert.equal(crossSite.status, 403)
    const spoofedForwardedHost = await request(handler, '/api/admin/products', {
      method: 'POST', token: ADMIN.token, body: validProduct(),
      headers: { Origin: 'https://evil.example', 'X-Forwarded-Host': 'evil.example' },
    })
    assert.equal(spoofedForwardedHost.status, 403, 'untrusted forwarded-host must not bypass the Origin check')

    // Unauthorized read of private staff rows is rejected too.
    assert.equal((await request(handler, '/api/admin/products', { token: CUSTOMER.token })).status, 403)
    assert.equal((await request(handler, '/api/admin/products', { token: ADMIN.token })).status, 200)

    // Staff session compatibility endpoint only exposes admin emails.
    assert.deepEqual((await request(handler, '/api/session', { token: ADMIN.token })).data, { email: ADMIN.email })
    assert.deepEqual((await request(handler, '/api/session', { token: CUSTOMER.token })).data, { email: null })
    assert.deepEqual((await request(handler, '/api/session')).data, { email: null })

    // ---- Admin creates a draft product; it must start unpublished ----
    const createAttempt = await request(handler, '/api/admin/products', {
      method: 'POST', token: ADMIN.token,
      body: validProduct({ is_published: true, is_archived: true, id: '00000000-0000-4000-8000-000000000000', created_at: '1999-01-01T00:00:00Z' }),
    })
    assert.equal(createAttempt.status, 201, JSON.stringify(createAttempt.data))
    assert.equal(createAttempt.data.is_published, false, 'new products must start unpublished')
    assert.equal(createAttempt.data.is_archived, false)
    assert.equal(createAttempt.data.sku, 'BT-PREVIEW-TEST-001')
    assert.equal(createAttempt.data.selling_price_lkr, 4500)
    assert.equal(createAttempt.data.stock_quantity, 3)
    assert.notEqual(createAttempt.data.id, '00000000-0000-4000-8000-000000000000')
    assert.notEqual(createAttempt.data.created_at, '1999-01-01T00:00:00Z')
    const productId = createAttempt.data.id

    // Duplicate SKU is rejected.
    const duplicate = await request(handler, '/api/admin/products', {
      method: 'POST', token: ADMIN.token, body: validProduct({ sku: 'bt-preview-test-001' }),
    })
    assert.equal(duplicate.status, 409)

    // Draft is absent from the public Store and no private fields leak.
    let products = (await site()).products
    assert(!products.some((p) => p.sku === 'BT-PREVIEW-TEST-001'))

    // ---- Publishing makes the product appear in the Store ----
    const publish = await request(handler, '/api/admin/products/' + productId, {
      method: 'PUT', token: ADMIN.token, body: { is_published: true },
    })
    assert.equal(publish.status, 200)
    assert.equal(publish.data.is_published, true)
    products = (await site()).products
    const visible = products.find((p) => p.sku === 'BT-PREVIEW-TEST-001')
    assert(visible, 'published product must appear in public Store')
    assert.equal(visible.priceLKR, 4500)
    assert.equal(visible.availability, 'in_stock')
    assert.equal(visible.featured, false)
    assert.equal(visible.department, 'Computer & Laptop Accessories')
    assert.equal(visible.category, 'Keyboards')
    assert.match(visible.detail, /color: black/)
    for (const privateField of ['stock_quantity', 'internal_notes', 'proposed_price_lkr', 'price_approved', 'is_archived']) {
      assert(!Object.hasOwn(visible, privateField), `public product must not expose ${privateField}`)
    }

    // ---- Stock changes are reflected in the Store and preserve other fields ----
    const outOfStock = await request(handler, '/api/admin/products/' + productId, {
      method: 'PUT', token: ADMIN.token, body: { stock_quantity: 0 },
    })
    assert.equal(outOfStock.status, 200)
    assert.equal(outOfStock.data.sku, 'BT-PREVIEW-TEST-001')
    assert.equal(outOfStock.data.selling_price_lkr, 4500)
    assert.equal(outOfStock.data.is_published, true)
    assert.equal((await site()).products.find((p) => p.id === productId).availability, 'out_of_stock')

    const backInStock = await request(handler, '/api/admin/products/' + productId, {
      method: 'PUT', token: ADMIN.token, body: { stock_quantity: 7 },
    })
    assert.equal(backInStock.status, 200)
    assert.equal(backInStock.data.is_published, true)
    assert.equal((await site()).products.find((p) => p.id === productId).availability, 'in_stock')

    // Non-admin cannot change stock or publication either.
    assert.equal((await request(handler, '/api/admin/products/' + productId, {
      method: 'PUT', token: CUSTOMER.token, body: { stock_quantity: 100 },
    })).status, 403)
    assert.equal(fake.state.products[0].stock_quantity, 7)

    // Invalid inputs are rejected without mutation.
    assert.equal((await request(handler, '/api/admin/products/' + productId, {
      method: 'PUT', token: ADMIN.token, body: { stock_quantity: -5 },
    })).status, 400)
    assert.equal((await request(handler, '/api/admin/products/' + productId, {
      method: 'PUT', token: ADMIN.token, body: { availability: 'maybe' },
    })).status, 400)
    assert.equal(fake.state.products[0].stock_quantity, 7)

    // ---- Archiving removes it from the Store ----
    const archived = await request(handler, '/api/admin/products/' + productId, {
      method: 'DELETE', token: ADMIN.token,
    })
    assert.equal(archived.status, 200)
    assert(!(await site()).products.some((p) => p.id === productId))
    assert.equal(fake.state.products[0].is_archived, true)
    assert.equal(fake.state.products[0].is_published, false)

    // Audit trail recorded for allowed mutations only.
    assert(fake.state.auditLogs.some((entry) => entry.action === 'product.created' && entry.actor_id === ADMIN.id))
    assert(fake.state.auditLogs.some((entry) => entry.action === 'product.updated'))
    assert(fake.state.auditLogs.some((entry) => entry.action === 'product.archived'))
  } finally {
    await fake.close()
  }
})

test('Store catalog is independent of the tracking upstream, while tracking is preserved when present', async () => {
  const fake = await startFakeSupabase()
  // Reserve a port and close it immediately so the upstream is guaranteed unreachable.
  const probe = createServer()
  probe.listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const deadOrigin = `http://127.0.0.1:${probe.address().port}`
  await new Promise((resolve, reject) => probe.close((error) => (error ? reject(error) : resolve())))
  let upstream = null
  try {
    // Seed one published product directly in the fake project.
    fake.state.products.push({
      id: crypto.randomUUID(), sku: 'BT-LIVE-001', name: 'Published product', brand: null, category_id: CATEGORY_ID,
      subcategory: 'Mouse', description: '', specifications: {}, selling_price_lkr: 2500, proposed_price_lkr: null,
      price_approved: true, stock_quantity: 2, availability: 'in_stock', warranty: null, is_featured: true,
      is_published: true, is_archived: false, internal_notes: null,
      created_at: '2026-12-15T00:00:00Z', updated_at: '2026-12-15T00:00:00Z',
    })

    // Upstream configured but down: /api/site still succeeds with the Store catalog.
    const downHandler = createWebsiteApiHandler({
      SUPABASE_URL: fake.origin, SUPABASE_ANON_KEY: ANON_KEY, BISHOP_TRACKING_UPSTREAM_URL: deadOrigin,
    })
    const downSite = await request(downHandler, '/api/site')
    assert.equal(downSite.status, 200)
    assert.equal(downSite.data.products.length, 1)
    assert.equal(downSite.data.products[0].sku, 'BT-LIVE-001')
    assert.equal(downSite.data.products[0].featured, true)
    assert.deepEqual(downSite.data.tickets, [])
    const downTracking = await request(downHandler, '/api/tracking?ref=BT-LEGACY1')
    assert.equal(downTracking.status, 503)

    // Upstream available: tickets and tracking proxy still work through Node.
    upstream = await startFakeUpstream()
    const upHandler = createWebsiteApiHandler({
      SUPABASE_URL: fake.origin, SUPABASE_ANON_KEY: ANON_KEY, BISHOP_TRACKING_UPSTREAM_URL: upstream.origin,
    })
    const upSite = await request(upHandler, '/api/site')
    assert.equal(upSite.status, 200)
    assert.equal(upSite.data.products[0].sku, 'BT-LIVE-001')
    assert.equal(upSite.data.tickets[0].ref, 'BT-LEGACY1')
    const proxied = await request(upHandler, '/api/tracking?ref=BT-LEGACY1')
    assert.equal(proxied.status, 200)
    assert.equal(proxied.data.ref, 'BT-LEGACY1')

    // Without any upstream, public tracking falls back to Supabase RPCs.
    const rpcHandler = createWebsiteApiHandler({ SUPABASE_URL: fake.origin, SUPABASE_ANON_KEY: ANON_KEY })
    const known = await request(rpcHandler, '/api/tracking?ref=' + 'BT-' + 'a1'.repeat(20), {
      headers: { 'CF-Connecting-IP': '198.51.100.10' },
    })
    assert.equal(known.status, 200)
    assert.equal(fake.state.trackingSources.at(-1), '198.51.100.10')
    assert.equal(known.data.kind, 'repair')
    assert.equal(known.data.stage, 'repairing')
    assert.equal(known.data.progress, 60)
    assert.equal(known.data.updates.length, 1)
    const unknown = await request(rpcHandler, '/api/tracking?ref=BT-UNKNOWN', {
      headers: { 'CF-Connecting-IP': '198.51.100.10' },
    })
    assert.equal(unknown.status, 404)
    const missingClientIp = await request(rpcHandler, '/api/tracking?ref=BT-UNKNOWN')
    assert.equal(missingClientIp.status, 503)
    // Private-key unlock stays a legacy SQLite workflow; 404 in cloud mode without upstream.
    const unlock = await request(rpcHandler, '/api/tracking/access', { method: 'POST', body: { ref: 'BT-X', key: 'y' } })
    assert.equal(unlock.status, 404)
  } finally {
    if (upstream) await upstream.close()
    await fake.close()
  }
})

test('configured Supabase failures surface as JSON 503 instead of crashing', async () => {
  const fake = await startFakeSupabase()
  try {
    fake.state.failProductReads = true
    const handler = createWebsiteApiHandler({ SUPABASE_URL: fake.origin, SUPABASE_ANON_KEY: ANON_KEY })
    const response = await request(handler, '/api/site')
    assert.equal(response.status, 503)
    assert.equal(response.data.error, 'The online catalog is temporarily unavailable.')
  } finally {
    await fake.close()
  }
})

test('missing Supabase configuration returns a clean JSON 503 instead of throwing', async () => {
  const unconfigured = createWebsiteApiHandler({})
  const response = await request(unconfigured, '/api/site')
  assert.equal(response.status, 503)
  assert.equal(response.data.error, 'The online catalog is temporarily unavailable.')
  // Placeholder values from a copied .env.example must not count as configured.
  const placeholder = createWebsiteApiHandler({
    SUPABASE_URL: 'https://your-project-ref.supabase.co',
    SUPABASE_ANON_KEY: 'your-supabase-publishable-or-anon-key',
  })
  assert.equal((await request(placeholder, '/api/site')).status, 503)
})

test('Vite/Node middleware adapter exposes the same /api behavior over HTTP', async () => {
  const fake = await startFakeSupabase()
  const { createCloudApiMiddleware } = await import('../server/cloud-api.mjs')
  const middleware = createCloudApiMiddleware({ SUPABASE_URL: fake.origin, SUPABASE_ANON_KEY: ANON_KEY })
  const server = createServer((request, response) => {
    middleware(request, response, () => send(response, 404, { error: 'not an api route' }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  try {
    // Public site
    const site = await fetch(origin + '/api/site')
    assert.equal(site.status, 200)
    assert((await site.json()).products.length === 0)

    // Admin create + publish through HTTP
    const created = await fetch(origin + '/api/admin/products', {
      method: 'POST',
      headers: { Authorization: `Bearer ${ADMIN.token}`, 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(validProduct()),
    })
    assert.equal(created.status, 201)
    const row = await created.json()
    assert.equal(row.is_published, false)

    const published = await fetch(origin + '/api/admin/products/' + row.id, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${ADMIN.token}`, 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify({ is_published: true }),
    })
    assert.equal(published.status, 200)
    assert.equal((await fetch(origin + '/api/site').then((r) => r.json())).products.length, 1)

    // Unauthorized and non-API routes
    const unauthorized = await fetch(origin + '/api/admin/products/' + row.id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_published: false }),
    })
    assert.equal(unauthorized.status, 401)
    assert.equal((await fetch(origin + '/not-api')).status, 404)
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
    await fake.close()
  }
})

test('product input validation keeps data intact', async () => {
  const fake = await startFakeSupabase()
  try {
    const handler = createWebsiteApiHandler({ SUPABASE_URL: fake.origin, SUPABASE_ANON_KEY: ANON_KEY })

    // Non-JSON requests are rejected.
    const formResponse = await handler(new Request(WEBSITE + '/api/admin/products', {
      method: 'POST', headers: { Authorization: `Bearer ${ADMIN.token}`, 'Content-Type': 'text/plain' }, body: '{}',
    }))
    assert.equal(formResponse.status, 415)

    const missingSku = await request(handler, '/api/admin/products', { method: 'POST', token: ADMIN.token, body: { name: 'No SKU' } })
    assert.equal(missingSku.status, 400)

    const negativePrice = await request(handler, '/api/admin/products', {
      method: 'POST', token: ADMIN.token, body: validProduct({ selling_price_lkr: -1 }),
    })
    assert.equal(negativePrice.status, 400)

    const badCategory = await request(handler, '/api/admin/products', {
      method: 'POST', token: ADMIN.token, body: validProduct({ category_id: 'not-a-uuid' }),
    })
    assert.equal(badCategory.status, 400)

    const badSpecs = await request(handler, '/api/admin/products', {
      method: 'POST', token: ADMIN.token, body: validProduct({ specifications: 'not json' }),
    })
    assert.equal(badSpecs.status, 400)
    assert.equal(fake.state.products.length, 0)

    // Valid create, then SKU change collisions and validation errors keep the row unchanged.
    const first = await request(handler, '/api/admin/products', { method: 'POST', token: ADMIN.token, body: validProduct() })
    const second = await request(handler, '/api/admin/products', {
      method: 'POST', token: ADMIN.token, body: validProduct({ sku: 'BT-PREVIEW-TEST-002', name: 'Second' }),
    })
    assert.equal(first.status, 201)
    assert.equal(second.status, 201)
    const secondId = second.data.id

    const collision = await request(handler, '/api/admin/products/' + secondId, {
      method: 'PUT', token: ADMIN.token, body: { sku: 'bt-preview-test-001' },
    })
    assert.equal(collision.status, 409)
    assert.equal(fake.state.products.find((p) => p.id === secondId).sku, 'BT-PREVIEW-TEST-002')

    const emptyPatch = await request(handler, '/api/admin/products/' + secondId, {
      method: 'PUT', token: ADMIN.token, body: {},
    })
    assert.equal(emptyPatch.status, 400)

    const badId = await request(handler, '/api/admin/products/not-a-uuid', {
      method: 'PUT', token: ADMIN.token, body: { is_published: true },
    })
    assert.equal(badId.status, 404)

    const missingProduct = await request(handler, '/api/admin/products/' + crypto.randomUUID(), {
      method: 'PUT', token: ADMIN.token, body: { is_published: true },
    })
    assert.equal(missingProduct.status, 404)

    // Unknown system fields are ignored on create and update.
    const injected = await request(handler, '/api/admin/products/' + secondId, {
      method: 'PUT', token: ADMIN.token, body: { id: '00000000-0000-4000-8000-000000000000', is_archived: false, is_published: true, created_at: '1999-01-01T00:00:00Z' },
    })
    assert.equal(injected.status, 200)
    assert.equal(injected.data.id, secondId)
    assert.notEqual(injected.data.created_at, '1999-01-01T00:00:00Z')

    // Same-origin request with an extra header still succeeds.
    const ok = await request(handler, '/api/admin/products', { method: 'POST', token: ADMIN.token, body: validProduct({ sku: 'BT-PREVIEW-TEST-003' }), headers: { Origin: WEBSITE, 'X-Requested-With': 'test' } })
    assert.equal(ok.status, 201)
  } finally {
    await fake.close()
  }
})

test('Cloudflare Pages routing configuration keeps Functions scoped to /api/*', async () => {
  const { readFile } = await import('node:fs/promises')
  const routes = JSON.parse(await readFile(new URL('../public/_routes.json', import.meta.url), 'utf8'))
  assert.equal(routes.version, 1)
  assert.deepEqual(routes.include, ['/api/*'], 'Functions must only intercept /api/* so SPA deep links keep using _redirects')
  assert.deepEqual(routes.exclude, [])
  const functionSource = await readFile(new URL('../functions/api/[[path]].js', import.meta.url), 'utf8')
  assert.match(functionSource, /export async function onRequest/)
})
