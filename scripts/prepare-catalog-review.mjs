import { spawnSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { resolve } from 'node:path'
import { readFileSync, existsSync } from 'node:fs'

const database = resolve(process.env.BISHOP_REVIEW_DB_PATH || 'data/catalog-review-preview.sqlite')
const environment = { ...process.env, BISHOP_DB_PATH: database }
for (const script of ['scripts/import-catalog.mjs', 'scripts/import-games.mjs']) {
  const result = spawnSync(process.execPath, [script], { cwd: process.cwd(), env: environment, stdio: 'inherit' })
  if (result.status !== 0) throw new Error(`${script} did not complete successfully.`)
}
const db = new DatabaseSync(database)
try {
  const update = db.prepare("UPDATE catalog SET payload=json_set(payload,'$.published',json('true')) WHERE kind='product'")
  const changed = Number(update.run().changes)
  const products = db.prepare("SELECT payload FROM catalog WHERE kind='product'").all().map(row => JSON.parse(row.payload))
  const fixture = JSON.parse(readFileSync('scripts/fixtures/game-catalog-seed.json', 'utf8'))
  const games = products.filter(item => item.category === 'Games')
  if (games.length !== fixture.length) throw new Error(`Expected ${fixture.length} review games, found ${games.length}.`)
  for (const item of products) {
    if (item.image_url?.startsWith('/catalog/')) {
      const path = resolve('public', item.image_url.slice(1))
      if (!existsSync(path)) throw new Error(`Missing local catalog image for ${item.sku}: ${path}`)
    }
  }
  console.log(`Isolated review catalog ready at ${database}: ${products.length} published-for-review products (${games.length} games); ${changed} visibility flags enabled in this review database only.`)
  console.log('Start the frontend with BISHOP_DB_PATH pointing to this file and BISHOP_CATALOG_REVIEW_PREVIEW=1. Never use this review DB as production data.')
} finally { db.close() }
