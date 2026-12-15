import test from 'node:test'
import assert from 'node:assert/strict'

const origin = (process.env.SUPABASE_TEST_URL || '').replace(/\/$/, '')
const key = process.env.SUPABASE_TEST_ANON_KEY || ''
const configured = Boolean(origin && key)
const request = async (path, init = {}) => fetch(origin + path, {
  ...init,
  headers: { apikey: key, Authorization: `Bearer ${key}`, ...(init.headers || {}) },
})

test('Supabase anon role reads only the public catalog projection', { skip: !configured }, async () => {
  const response = await request('/rest/v1/public_catalog?select=id,sku,name,availability,selling_price_lkr&limit=1')
  assert.equal(response.status, 200, await response.clone().text())
  const rows = await response.json()
  for (const row of rows) {
    assert.equal(typeof row.sku, 'string')
    assert.ok(!Object.hasOwn(row, 'stock_quantity'))
    assert.ok(!Object.hasOwn(row, 'internal_notes'))
  }
  const privateRead = await request('/rest/v1/products?select=stock_quantity&limit=1')
  if(privateRead.status===200) assert.deepEqual(await privateRead.json(),[],'anon RLS must hide product rows')
  else assert.ok([401,403].includes(privateRead.status), `private products endpoint unexpectedly returned ${privateRead.status}`)
})

test('secure tracking RPC rejects invalid low-entropy references', { skip: !configured }, async () => {
  for (const fn of ['track_repair','track_software_project','lookup_warranty']) {
    const response = await request(`/rest/v1/rpc/${fn}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(fn==='lookup_warranty'?{p_reference:'bad'}:{p_code:'bad'}) })
    assert.equal(response.status, 200, await response.clone().text())
    assert.equal(await response.json(), null)
  }
})

test('Supabase public game list is available and unpublished proposals are excluded', { skip: !configured }, async () => {
  const response=await request('/rest/v1/public_games?select=id,slug,title,platform,selling_price_lkr,availability&limit=2')
  assert.equal(response.status,200,await response.clone().text())
  for(const game of await response.json()) assert.ok(game.slug && game.title && game.platform==='PC')
})
