import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const databasePath = resolve(process.env.BISHOP_DB_PATH || 'data/bishop.sqlite')
const sourcePath = resolve('scripts/fixtures/catalog-update-products.json')
const products = JSON.parse(readFileSync(sourcePath, 'utf8'))
if (products.length !== 76 || new Set(products.map(product => product.sku)).size !== 76) {
  throw new Error('Catalog source must contain exactly 76 unique SKU rows.')
}
if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 })
const databaseExisted = databasePath !== ':memory:' && existsSync(databasePath)
const db = new DatabaseSync(databasePath)
if (databaseExisted) {
  db.exec('PRAGMA wal_checkpoint(FULL)')
  const backup = databasePath + '.before-catalog-' + new Date().toISOString().replaceAll(':', '-') + '.bak'
  const safeBackup = backup.replaceAll("'", "''")
  db.exec(`VACUUM INTO '${safeBackup}'`)
  console.log('Existing database backed up to ' + backup)
}
try {
  db.exec('CREATE TABLE IF NOT EXISTS catalog (kind TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY (kind, id));')
  const rows = db.prepare("SELECT id, payload FROM catalog WHERE kind = 'product'").all()
  const bySku = new Map(rows.map(row => [JSON.parse(row.payload).sku, row]))
  const insert = db.prepare('INSERT INTO catalog (kind, id, payload) VALUES (?, ?, ?)')
  const update = db.prepare('UPDATE catalog SET payload = ? WHERE kind = ? AND id = ?')
  let inserted = 0
  let alreadyPresent = 0
  let imagesAdded = 0
  let removedLegacyDemo = 0
  db.exec('BEGIN IMMEDIATE')
  try {
    // Remove only the known deterministic sample cards from the old catalog seed.
    // Real products use owner-managed IDs/SKUs and remain untouched by this cleanup.
    const placeholders = Array.from({ length: 16 }, (_, index) => `'s${index + 1}'`).join(',')
    const cleanup = db.prepare(`DELETE FROM catalog WHERE kind = 'product' AND id IN (${placeholders})`).run()
    removedLegacyDemo = Number(cleanup.changes)
    for (const input of products) {
      const prior = bySku.get(input.sku)
      if (prior) {
        alreadyPresent++
        const existing = JSON.parse(prior.payload)
        if (input.imageUrl && !existing.image_url) {
          existing.image_url = input.imageUrl
          existing.imageAlt = input.imageAlt || existing.name
          update.run(JSON.stringify(existing), 'product', prior.id)
          imagesAdded++
        }
        continue
      }
      const id = 'catalog-' + input.sku.toLowerCase()
      const record = {
        id, sku: input.sku, name: input.name,
        name_si: '', category: input.category,
        department: input.department, detail: input.detail,
        brand: '', price: input.priceLKR ?? 0,
        priceLKR: input.priceLKR,
        priceStatus: input.priceLKR === null ? 'on_request' : 'draft',
        priceBasis: input.priceBasis, stock: input.stock,
        image_url: input.imageUrl || null, imageAlt: input.imageAlt || '', warranty: '',
        featured: false, published: false,
        updated_at: new Date().toISOString(),
      }
      insert.run('product', id, JSON.stringify(record))
      inserted++
    }
    db.exec('COMMIT')
  } catch (error) { db.exec('ROLLBACK'); throw error }
  console.log(`Catalog import: ${inserted} inserted, ${alreadyPresent} existing SKU rows preserved, ${imagesAdded} missing matched photos added, ${removedLegacyDemo} old sample cards removed; source totals ${products.length} SKUs / ${products.reduce((sum, item) => sum + item.stock, 0)} units.`)
  console.log('New rows are unpublished. Draft estimates require admin review before a price can be approved and published.')
} finally { db.close() }
