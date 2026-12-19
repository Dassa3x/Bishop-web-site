import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const inventory = JSON.parse(await readFile(new URL('./fixtures/bishop-pc-games.json', import.meta.url), 'utf8'))

test('PC Games inventory seed contains only the approved 19 draft listings and prices', () => {
  assert.equal(inventory.length, 19)
  assert.equal(new Set(inventory.map(game => game.slug)).size, 19)
  assert.equal(inventory.filter(game => game.series === 'Call of Duty').length, 10)
  assert.equal(inventory.filter(game => game.series === 'Need for Speed').length, 8)
  assert.equal(inventory.filter(game => game.series === 'Far Cry').length, 1)
  assert.equal(inventory.filter(game => game.selling_price_lkr === 100).length, 15)
  assert.equal(inventory.filter(game => game.selling_price_lkr === 250).length, 4)
  assert(inventory.every(game => !game.is_published && game.verification_status === 'pending_verification'))
  const unbound = inventory.find(game => game.slug === 'need-for-speed-unbound-2022')
  assert.equal(unbound?.is_published, false)
  assert.equal(inventory.some(game => /modern warfare 4|mw4/i.test(game.title)), false)
  const farCry = inventory.find(game => game.slug === 'far-cry-6-2021')
  assert.deepEqual(farCry.categories, ['Action & Adventure', 'Open World', 'Shooting & War'])
})
