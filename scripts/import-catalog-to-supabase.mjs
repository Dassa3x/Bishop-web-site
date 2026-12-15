import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const baseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
if (!baseUrl || !serviceKey) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in a protected server environment; never use a browser key for this import.')
if (!/^https:\/\//.test(baseUrl)) throw new Error('SUPABASE_URL must use HTTPS.')
const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' }

async function rest(path, options = {}) {
  const response = await fetch(baseUrl + path, { ...options, headers: { ...headers, ...options.headers } })
  const text = await response.text()
  if (!response.ok) throw new Error(`Supabase ${response.status} at ${path}: ${text.slice(0, 800)}`)
  return text ? JSON.parse(text) : null
}

const fixtures = JSON.parse(await readFile(resolve('scripts/fixtures/catalog-update-products.json'), 'utf8'))
const categories = await rest('/rest/v1/categories?select=id,slug,department')
const roots = new Map(categories.filter(c => ['computer-accessories','mobile-accessories'].includes(c.slug)).map(c => [c.slug, c.id]))
if (!roots.has('computer-accessories') || !roots.has('mobile-accessories')) throw new Error('Apply the Bishop website migration before importing catalog data.')
const prior = await rest('/rest/v1/products?select=id,sku')
const existingBySku = new Map(prior.map(item => [item.sku.toLowerCase(), item.id]))
const priorImages = await rest('/rest/v1/product_images?select=product_id,storage_path')
const productsWithImages = new Set(priorImages.map(item => item.product_id))
const attributionText = await readFile(resolve('scripts/fixtures/catalog-image-attributions.csv'), 'utf8')
const attributionRows = attributionText.trim().split(/\r?\n/).slice(1).map(line => {
  const match = line.match(/^([^,]+),([^,]+),([^,]+),([^,]+),([^,]+),"?(.*)"?$/)
  return match ? { sku: match[1], path: match[3], notes: match[6] } : null
}).filter(Boolean)
const approvedImage = new Map(attributionRows.filter(row => row.notes.toLowerCase().includes('owner confirmed')).map(row => [row.sku, row.path]))
const sourceTypes = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }
let inserted = 0, preserved = 0, imageCount = 0

for (const entry of fixtures) {
  let productId = existingBySku.get(entry.sku.toLowerCase())
  if (productId) preserved++
  else {
  const computer = entry.department.toLowerCase().includes('computer')
  const productPayload = {
    sku: entry.sku,
    name: entry.name,
    brand: null,
    category_id: roots.get(computer ? 'computer-accessories' : 'mobile-accessories'),
    subcategory: entry.category || null,
    description: entry.detail || '',
    specifications: {},
    selling_price_lkr: null,
    proposed_price_lkr: entry.priceStatus === 'draft' && entry.priceLKR != null ? entry.priceLKR : null,
    price_approved: false,
    stock_quantity: Number.isInteger(entry.stock) ? entry.stock : null,
    availability: entry.stockStatus === 'in_stock' ? 'in_stock' : entry.stockStatus === 'out_of_stock' ? 'out_of_stock' : 'check_availability',
    warranty: null,
    is_featured: false,
    is_published: false,
    internal_notes: [entry.priceBasis, `Image research: ${entry.imageStatus || 'not reviewed'}`].filter(Boolean).join('\n'),
  }
  const created = await rest('/rest/v1/products?on_conflict=sku', {
    method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify([productPayload]),
  })
  const saved = created?.[0]
  if (!saved) {
    const found = await rest(`/rest/v1/products?select=id&sku=eq.${encodeURIComponent(entry.sku)}&limit=1`)
    if (!found?.[0]) throw new Error(`Could not locate imported SKU ${entry.sku} after conflict.`)
    productId = found[0].id
    preserved++
  } else {
    productId = saved.id
    inserted++
  }
  }

  const imageFile = approvedImage.get(entry.sku)
  if (!imageFile || productsWithImages.has(productId)) continue
  const path = resolve(imageFile)
  const ext = path.slice(path.lastIndexOf('.')).toLowerCase()
  const contentType = sourceTypes[ext]
  if (!contentType) continue
  const bytes = await readFile(path)
  if (bytes.length > 5 * 1024 * 1024) throw new Error(`Image exceeds 5 MB: ${imageFile}`)
  const storagePath = `catalog/${entry.sku.toLowerCase()}${ext}`
  const upload = await fetch(`${baseUrl}/storage/v1/object/product-images/${storagePath}`, {
    method: 'POST', headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': contentType, 'x-upsert': 'false' }, body: bytes,
  })
  if (!upload.ok && upload.status !== 409) throw new Error(`Storage upload failed for ${entry.sku}: ${(await upload.text()).slice(0, 500)}`)
  await rest('/rest/v1/product_images?on_conflict=product_id,storage_path', {
    method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify([{ product_id: productId, storage_path: storagePath, alt_text: `${entry.name} product photo`, sort_order: 0, is_primary: true, rights_verified: true }]),
  })
  productsWithImages.add(productId)
  imageCount++
}

console.log(JSON.stringify({ sourceRows: fixtures.length, inserted, preservedExisting: preserved, uploadedAuthorizedImages: imageCount, published: 0, priceApprovals: 0 }, null, 2))
console.log('Catalog rows remain unpublished; proposed prices remain unapproved. Review in the secured admin workflow before public launch.')
