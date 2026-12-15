import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, rm, rmdir, unlink } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { createWebsiteApi } from '../server/api.mjs'
import { stages } from '../src/lib/tracking-model.ts'

const email = 'staff@example.test'
const password = 'testing-only-aQX46pZ'
const record = {
  kind: 'repair', category: 'laptop', stage: 'received', progress: 0, priority: 'high', ref: 'BT-9150',
  startedOn: '2026-12-10', dueOn: '2026-12-15', title: '', model: 'Private model',
  issue: 'Private issue', assignee: 'Staff A', customerName: 'Private customer', customerPhone: 'Private contact',
  internalNotes: 'Staff-only diagnostic details', customerUpdate: 'We have received your device.',
  archived: false, published: true,
}

async function start(env) {
  const api = createWebsiteApi(env)
  const server = createServer((req, res) => api.middleware(req, res, () => res.writeHead(404).end()))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/api'
  return {
    async request(path, method = 'GET', body, cookie) {
      const response = await fetch(base + path, {
        method, headers: {
          ...(body && { 'Content-Type': 'application/json' }),
          ...(cookie && { Cookie: cookie }),
        },
        body: body && JSON.stringify(body),
      })
      return { status: response.status, headers: response.headers, data: await response.json() }
    },
    async close() {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
      api.close()
    },
  }
}

test('staff changes persist and public and private views expose only their own fields', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'bishop-tracking-test-'))
  const database = join(directory, 'tickets.sqlite')
  const env = { BISHOP_DB_PATH: database, BISHOP_ADMIN_EMAIL: email, BISHOP_ADMIN_PASSWORD: password }
  let app = await start(env)
  try {
    assert.equal((await app.request('/admin/tickets')).status, 401)
    assert.equal((await app.request('/admin/tickets', 'POST', record)).status, 401)
    assert.equal((await app.request('/site')).data.tickets.length, 0)
    const login = await app.request('/session', 'POST', { email, password })
    assert.equal(login.status, 200)
    assert.match(login.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/)
    const cookie = login.headers.get('set-cookie').split(';')[0]
    const created = await app.request('/admin/tickets', 'POST', record, cookie)
    assert.equal(created.status, 201)
    const { ticket, accessKey } = created.data
    assert.match(accessKey, /^[\w-]{32}$/)

    const second = await app.request('/admin/tickets', 'POST', {
      ...record, kind: 'project', ref: 'SW-5210', title: 'Confidential project', category: 'pos', stage: 'development', progress: 47,
    }, cookie)
    assert.equal(second.status, 201)
    assert.equal((await app.request('/site')).data.tickets.length, 2)
    const publicLookup = await app.request('/tracking?ref=bt%209150')
    assert.equal(publicLookup.status, 200)
    assert.equal(publicLookup.data.progress, 0)
    assert.deepEqual(publicLookup.data.latestUpdate, { text: record.customerUpdate, at: ticket.updatedAt })
    for (const field of ['customerName', 'customerPhone', 'issue', 'model', 'notes', 'updates', 'title', 'assignee', 'internalNotes', 'accessKey']) {
      assert(!Object.hasOwn(publicLookup.data, field))
      assert((await app.request('/site')).data.tickets.every(value => !Object.hasOwn(value, field)))
    }

    const privateView = await app.request('/tracking/access', 'POST', { ref: ticket.ref, key: accessKey })
    assert.equal(privateView.status, 200)
    assert.equal(privateView.data.model, record.model)
    assert.equal(privateView.data.updates[0].text, record.customerUpdate)
    assert(!Object.hasOwn(privateView.data, 'customerName'))
    assert(!Object.hasOwn(privateView.data, 'internalNotes'))
    assert.equal((await app.request('/tracking/access', 'POST', { ref: second.data.ticket.ref, key: accessKey })).status, 404)

    const route = '/admin/tickets/' + ticket.id
    const updates = { ...ticket, stage: 'parts', progress: 54, customerUpdate: 'Replacement parts have been ordered.' }
    const moved = await app.request(route, 'PUT', updates, cookie)
    assert.equal(moved.status, 200)
    assert.equal(moved.data.ticket.progress, 54)
    assert.equal((await app.request(route, 'PUT', updates, cookie)).status, 409)
    await app.close()
    app = await start(env)
    const publicAfterMove = await app.request('/tracking?ref=BT-9150')
    assert.equal(publicAfterMove.data.stage, 'parts')
    assert.equal(publicAfterMove.data.latestUpdate.text, 'Replacement parts have been ordered.')
    assert.equal((await app.request('/admin/tickets', 'GET', undefined, cookie)).status, 200)
    const archived = await app.request(route, 'PUT', { ...moved.data.ticket, stage: 'completed', archived: true }, cookie)
    assert.equal(archived.data.ticket.progress, 100)
    assert.equal((await app.request('/tracking?ref=BT-9150')).status, 404)
    assert.equal((await app.request('/tracking/access', 'POST', { ref: ticket.ref, key: accessKey })).data.stage, 'completed')
    const rotated = await app.request(route, 'PUT', { ...archived.data.ticket, rotateKey: true }, cookie)
    assert.notEqual(rotated.data.accessKey, accessKey)
    assert.equal((await app.request('/tracking/access', 'POST', { ref: ticket.ref, key: accessKey })).status, 404)
    assert.equal((await app.request('/tracking/access', 'POST', { ref: ticket.ref, key: rotated.data.accessKey })).status, 200)
    await app.request('/session', 'DELETE', undefined, cookie)
    assert.equal((await app.request('/admin/tickets', 'GET', undefined, cookie)).status, 401)
  } finally {
    await app.close()
    for (const name of ['tickets.sqlite', 'tickets.sqlite-wal', 'tickets.sqlite-shm']) {
      await unlink(join(directory, name)).catch(error => { if (error.code !== 'ENOENT') throw error })
    }
    await rmdir(directory)
  }
})

test('live catalog starts empty and sample catalog is opt-in', async () => {
  const live = await start({ BISHOP_DB_PATH: ':memory:', ADMIN_INITIAL_PASSWORD: password })
  try {
    const snapshot = (await live.request('/site')).data
    assert.deepEqual(snapshot.products, [])
    assert.deepEqual(snapshot.projects, [])
    assert.equal(snapshot.demo, false)
    const login = await live.request('/session', 'POST', { username: 'bishop', password })
    assert.equal(login.status, 200)
  } finally {
    await live.close()
  }
})

test('catalog visibility requires price review and public payload omits internal pricing research', async () => {
  const app = await start({ BISHOP_DB_PATH: ':memory:', ADMIN_INITIAL_PASSWORD: password, BISHOP_UPLOAD_DIR: 'data/test-catalog-uploads' })
  try {
    assert.equal((await app.request('/admin/products')).status, 401)
    const session = await app.request('/session', 'POST', { username: 'bishop', password })
    const cookie = session.headers.get('set-cookie').split(';')[0]
    const base = { id: 'catalog-bt-test', name: 'Test item', name_si: '', sku: 'BT-TEST', category: 'Audio', department: 'Mobile Accessories', brand: '', price: 650, priceLKR: 650, priceStatus: 'draft', priceBasis: 'PRIVATE BASIS', detail: '', stock: 2, image_url: null, imageAlt: '', warranty: '', featured: false, published: true, updated_at: new Date().toISOString() }
    assert.equal((await app.request('/admin/products/' + base.id, 'PUT', base, cookie)).status, 200)
    let products = (await app.request('/site')).data.products
    assert(!products.some(product => product.sku === 'BT-TEST'))
    const approved = { ...base, priceStatus: 'approved' }
    assert.equal((await app.request('/admin/products/' + base.id, 'PUT', approved, cookie)).status, 200)
    products = (await app.request('/site')).data.products
    const visible = products.find(product => product.sku === 'BT-TEST')
    assert.equal(visible.priceLKR, 650)
    assert.equal(visible.availability, 'in_stock')
    assert(!Object.hasOwn(visible, 'stock'))
    assert(!Object.hasOwn(visible, 'priceBasis'))
    assert.equal((await app.request('/admin/uploads', 'POST', { type: 'image/gif', data: 'R0lGODlh' }, cookie)).status, 400)
  } finally { await app.close() }
})

test('review-only catalog preview can display pending price estimates without private research', async () => {
  const app = await start({ BISHOP_DB_PATH: ':memory:', ADMIN_INITIAL_PASSWORD: password, BISHOP_CATALOG_REVIEW_PREVIEW: '1' })
  try {
    const login = await app.request('/session', 'POST', { username: 'bishop', password })
    const cookie = login.headers.get('set-cookie').split(';')[0]
    const draft = { id: 'draft-review', name: 'Review item', name_si: '', sku: 'BT-REVIEW', category: 'Audio', brand: '', department: 'Mobile Accessories', detail: '', price: 1250, priceLKR: 1250, priceStatus: 'draft', priceBasis: 'PRIVATE RESEARCH', stock: 1, image_url: null, imageAlt: '', warranty: '', featured: false, published: true }
    await app.request('/admin/products/' + draft.id, 'PUT', draft, cookie)
    const product = (await app.request('/site')).data.products.find(item => item.id === draft.id)
    assert.equal(product.priceStatus, 'draft')
    assert.equal(product.priceLKR, 1250)
    assert(!Object.hasOwn(product, 'priceBasis'))
  } finally { await app.close() }
})

test('catalog import replaces only legacy sample cards and stays idempotent', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'bishop-catalog-import-'))
  const database = join(directory, 'catalog.sqlite')
  const db = new DatabaseSync(database)
  db.exec('CREATE TABLE catalog (kind TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY (kind, id))')
  const insert = db.prepare('INSERT INTO catalog (kind,id,payload) VALUES (?,?,?)')
  for (let i = 1; i <= 16; i++) insert.run('product', 's' + i, JSON.stringify({ id: 's' + i, sku: 'OLD-' + i, published: true }))
  insert.run('product', 'owner-managed', JSON.stringify({ id: 'owner-managed', sku: 'OWNER-001', name: 'Keep me' }))
  insert.run('product', 'known-package-item', JSON.stringify({ id: 'known-package-item', sku: 'BT-066', name: 'Owner-confirmed A100 name', image_url: null, priceLKR: 777, published: true }))
  db.close()
  const runImport = () => spawnSync(process.execPath, ['scripts/import-catalog.mjs'], { cwd: process.cwd(), env: { ...process.env, BISHOP_DB_PATH: database }, encoding: 'utf8' })
  try {
    const first = runImport()
    assert.equal(first.status, 0, first.stderr)
    const inspect = new DatabaseSync(database)
    let rows = inspect.prepare("SELECT id,payload FROM catalog WHERE kind='product'").all()
    assert.equal(rows.length, 77)
    assert(rows.some(row => row.id === 'owner-managed'))
    assert(!rows.some(row => /^s(?:[1-9]|1[0-6])$/.test(row.id)))
    const matchedPackage = rows.find(row => row.id === 'known-package-item')
    const matchedPayload = JSON.parse(matchedPackage.payload)
    assert.equal(matchedPayload.name, 'Owner-confirmed A100 name')
    assert.equal(matchedPayload.priceLKR, 777)
    assert.equal(matchedPayload.image_url, '/catalog/BT-066.webp')
    assert.equal(rows.filter(row => JSON.parse(row.payload).sku?.startsWith('BT-')).length, 76)
    assert.equal(rows.filter(row => JSON.parse(row.payload).image_url).length, 10)
    inspect.close()
    const second = runImport()
    assert.equal(second.status, 0, second.stderr)
    const repeat = new DatabaseSync(database)
    assert.equal(repeat.prepare("SELECT count(*) AS n FROM catalog WHERE kind='product'").get().n, 77)
    repeat.close()
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('service workflows match the public dashboard columns', () => {
  assert.deepEqual(stages.repair.map(stage => stage.en), [
    'Received', 'Diagnosing', 'Waiting for Parts', 'Repairing', 'Quality Testing', 'Ready to Collect', 'Completed',
  ])
  assert.deepEqual(stages.project.map(stage => stage.en), [
    'New Projects', 'Planning', 'UI/UX Design', 'Development', 'Testing', 'Deployment', 'Completed',
  ])
})

test('older stage values remain visible in the updated workflows', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'bishop-tracking-legacy-'))
  const database = join(directory, 'legacy.sqlite')
  const db = new DatabaseSync(database)
  db.exec('CREATE TABLE tickets (id TEXT PRIMARY KEY, ref TEXT NOT NULL UNIQUE, payload TEXT NOT NULL, secret_hash TEXT)')
  const insert = db.prepare('INSERT INTO tickets (id, ref, payload, secret_hash) VALUES (?, ?, ?, NULL)')
  for (const ticket of [
    { id: 'legacy-project', ref: 'SW-5211', kind: 'project', category: 'website', stage: 'review' },
    { id: 'legacy-repair', ref: 'BT-9151', kind: 'repair', category: 'laptop', stage: 'approval' },
  ]) {
    insert.run(ticket.id, ticket.ref, JSON.stringify({
      ...ticket, progress: 50, priority: 'normal', startedOn: '2026-12-10', dueOn: null,
      updatedAt: '2026-12-10T12:00:00.000Z', completedAt: null, published: true, archived: false,
      updates: [],
    }))
  }
  db.close()
  const app = await start({ BISHOP_DB_PATH: database })
  try {
    const { data } = await app.request('/site')
    assert.equal(data.tickets.find(ticket => ticket.ref === 'SW-5211').stage, 'testing')
    assert.equal(data.tickets.find(ticket => ticket.ref === 'BT-9151').stage, 'parts')
  } finally {
    await app.close()
    for (const name of ['legacy.sqlite', 'legacy.sqlite-wal', 'legacy.sqlite-shm']) {
      await unlink(join(directory, name)).catch(error => { if (error.code !== 'ENOENT') throw error })
    }
    await rmdir(directory)
  }
})

test('demonstration data is explicitly identified and staff login requires configuration', async () => {
  const app = await start({ BISHOP_DB_PATH: ':memory:', BISHOP_DEMO: '1' })
  try {
    const { data } = await app.request('/site')
    assert.equal(data.demo, true)
    assert.deepEqual([...new Set(data.tickets.map(ticket => ticket.kind))].sort(), ['project', 'repair'])
    assert(data.tickets.every(ticket => ticket.demo))
    assert.equal((await app.request('/session', 'POST', { email, password })).status, 503)
  } finally {
    await app.close()
  }
})

test('games seed as idempotent unpublished standard products without overwriting catalog data', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'bishop-game-seed-'))
  const database = join(directory, 'catalog.sqlite')
  const db = new DatabaseSync(database)
  db.exec('CREATE TABLE catalog (kind TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY (kind,id))')
  db.prepare('INSERT INTO catalog VALUES (?,?,?)').run('product', 'owner-game', JSON.stringify({ id: 'owner-game', sku: 'GAME-GTA-V', name: 'Owner reviewed GTA', published: true, stock: 8, priceLKR: 999 }))
  db.close()
  const runSeed = () => spawnSync(process.execPath, ['scripts/import-games.mjs'], { cwd: process.cwd(), env: { ...process.env, BISHOP_DB_PATH: database }, encoding: 'utf8' })
  try {
    const first = runSeed()
    assert.equal(first.status, 0, first.stderr)
    let inspect = new DatabaseSync(database)
    let rows = inspect.prepare("SELECT id,payload FROM catalog WHERE kind='product'").all()
    assert.equal(rows.length, 20)
    const owner = JSON.parse(rows.find(row => row.id === 'owner-game').payload)
    assert.equal(owner.name, 'Owner reviewed GTA')
    assert.equal(owner.priceLKR, 999)
    const seeded = rows.filter(row => row.id !== 'owner-game').map(row => JSON.parse(row.payload))
    assert.equal(seeded.length, 19)
    assert(seeded.every(item => item.category === 'Games' && item.priceLKR === null && item.priceStatus === 'on_request' && item.stock === 0 && !item.published))
    assert(seeded.every(item => item.image_url && item.detail.toLowerCase().includes('requirements')))
    inspect.close()
    const second = runSeed()
    assert.equal(second.status, 0, second.stderr)
    inspect = new DatabaseSync(database)
    assert.equal(inspect.prepare("SELECT count(*) AS n FROM catalog WHERE kind='product'").get().n, 20)
    inspect.close()
    const app = await start({ BISHOP_DB_PATH: database, ADMIN_INITIAL_PASSWORD: password })
    try {
      const login = await app.request('/session', 'POST', { username: 'bishop', password })
      const cookie = login.headers.get('set-cookie').split(';')[0]
      const productRows = await app.request('/admin/products', 'GET', undefined, cookie)
      const game = productRows.data.find(item => item.sku === 'GAME-GTA-IV')
      assert.equal(game.category, 'Games')
      assert.equal(game.published, false)
      assert.equal((await app.request('/admin/games', 'GET', undefined, cookie)).status, 404)
      const published = await app.request('/admin/products/' + game.id, 'PUT', { ...game, published: true }, cookie)
      assert.equal(published.status, 200)
      const site = (await app.request('/site')).data
      assert(site.products.some(item => item.sku === game.sku && item.category === 'Games'))
      assert(!Object.hasOwn(site, 'games'))
    } finally { await app.close() }
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('review catalog command prepares an isolated visible review database', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'bishop-review-catalog-'))
  const database = join(directory, 'review.sqlite')
  const prepared = spawnSync(process.execPath, ['scripts/prepare-catalog-review.mjs'], { cwd: process.cwd(), env: { ...process.env, BISHOP_REVIEW_DB_PATH: database }, encoding: 'utf8' })
  try {
    assert.equal(prepared.status, 0, prepared.stderr + prepared.stdout)
    const inspect = new DatabaseSync(database)
    const products = inspect.prepare("SELECT payload FROM catalog WHERE kind='product'").all().map(row => JSON.parse(row.payload))
    assert.equal(products.length, 96)
    assert.equal(products.filter(item => item.category === 'Games').length, 20)
    assert(products.every(item => item.published === true))
    assert(products.filter(item => item.priceStatus === 'draft').every(item => item.priceLKR !== null))
    inspect.close()
  } finally { await rm(directory, { recursive: true, force: true }) }
})
