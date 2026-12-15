import * as XLSX from '@e965/xlsx'
import type { Product } from './types'

const columns = ['sku','product_name','brand','main_category','subcategory','description','selling_price_lkr','availability','stock_quantity','image_reference','warranty','website_visibility']
const clean = (value: unknown) => String(value ?? '').trim()
const slugish = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export type ImportReview = { row: number; sku: string; product: Product | null; issue: string; mode: 'create' | 'update' | 'invalid'; priceProvided?: boolean; stockProvided?: boolean }

export function downloadProductTemplate() {
  const workbook = XLSX.utils.book_new()
  const instructions = [
    ['Bishop Technologies product import template'],
    ['Keep SKU unique. Empty cells do not clear existing values. New records are hidden until you publish them in Admin.'],
    ['Availability values: in_stock, out_of_stock, check_availability. Import never publishes products; review visibility in Admin.'],
    ['Image references are informational only. Import does not download or upload images; upload rights-verified images in Admin.'],
    ['Imported prices are proposals only and require separate admin approval. Stock quantity is never inferred from availability.'],
    ['Do not include purchase cost, profit, or supplier details in this public catalog import.'],
  ]
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(instructions), 'Instructions')
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([columns, ['', '', '', '', '', '', '', 'check_availability', '', '', '', 'hidden']]), 'Products')
  XLSX.writeFile(workbook, 'bishop-products-import-template.xlsx')
}

export function exportProducts(products: Product[]) {
  const rows = products.map(p => ({
    sku: p.sku, product_name: p.name, brand: p.brand, main_category: p.department || p.category,
    subcategory: p.department ? p.category : '', description: p.detail || '', selling_price_lkr: p.priceLKR ?? '',
    availability: p.availability || (p.stock > 0 ? 'in_stock' : p.stock === 0 ? 'out_of_stock' : 'check_availability'),
    stock_quantity: p.stock >= 0 ? p.stock : '', image_reference: p.image_url || '', warranty: p.warranty,
    website_visibility: p.published ? 'published' : 'hidden',
  }))
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows, { header: columns }), 'Products')
  XLSX.writeFile(workbook, 'bishop-products-export.xlsx')
}

export async function previewProductImport(file: File, existingProducts: Product[]): Promise<ImportReview[]> {
  if (file.size > 5 * 1024 * 1024) throw new Error('Import files must be 5 MB or smaller.')
  const bytes = await file.arrayBuffer()
  const book = XLSX.read(bytes, { type: 'array', cellDates: false, raw: false })
  const sheet = book.Sheets.Products || book.Sheets[book.SheetNames[0]]
  if (!sheet) throw new Error('The workbook has no product rows.')
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false })
  if (!rows.length) throw new Error('The selected file contains no product rows.')
  const seen = new Set<string>()
  return rows.map((row, index) => {
    const normalized = Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim().toLowerCase().replace(/[\s-]+/g, '_'), value]))
    const sku = clean(normalized.sku ?? normalized.product_id)
    const name = clean(normalized.product_name ?? normalized.name)
    if (!sku || !name) return { row: index + 2, sku, product: null, issue: 'SKU and product name are required.', mode: 'invalid' }
    const key = sku.toLowerCase()
    if (seen.has(key)) return { row: index + 2, sku, product: null, issue: 'Duplicate SKU within this file.', mode: 'invalid' }
    seen.add(key)
    const existing = existingProducts.find(p => p.sku.toLowerCase() === key)
    const text = (field: string, old: string) => clean(normalized[field]) || old
    const rawPrice = normalized.selling_price_lkr ?? normalized.selling_price ?? normalized.price
    const hasPrice = clean(rawPrice) !== ''
    const price = hasPrice ? Number(String(rawPrice).replace(/[, LKR]/g, '')) : undefined
    if (hasPrice && (!Number.isFinite(price) || price! < 0)) return { row: index + 2, sku, product: null, issue: 'Selling price must be a non-negative number.', mode: 'invalid' }
    const availability = clean(normalized.availability).toLowerCase()
    const rawStock = normalized.stock_quantity
    const stockProvided = clean(rawStock) !== ''
    const stock = stockProvided ? Number(rawStock) : undefined
    if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) return { row: index + 2, sku, product: null, issue: 'Stock quantity must be a whole non-negative number.', mode: 'invalid' }
    const category = text('subcategory', existing?.category || clean(normalized.main_category) || 'Accessories')
    const mainCategory = text('main_category', existing?.department || '')
    const image = text('image_reference', existing?.image_url || '')
    const effectiveStock = stock ?? existing?.stock
    const product: Product = {
      id: existing?.id || crypto.randomUUID(),
      name: text('product_name', existing?.name || name), name_si: existing?.name_si || '', sku,
      category, brand: text('brand', existing?.brand || ''),
      price: hasPrice ? Math.round(price!) : existing?.price ?? 0,
      priceLKR: hasPrice ? Math.round(price!) : existing?.priceLKR ?? null,
      priceStatus: hasPrice ? 'draft' : existing?.priceStatus ?? 'on_request',
      stock: effectiveStock ?? -1,
      availability: availability ? availability as Product['availability'] : existing?.availability ?? (effectiveStock === undefined ? 'check_availability' : effectiveStock > 0 ? 'in_stock' : 'out_of_stock'),
      department: mainCategory,
      detail: text('description', existing?.detail || ''), image_url: image || null,
      imageAlt: existing?.imageAlt || '', warranty: text('warranty', existing?.warranty || ''),
      featured: existing?.featured || false,
      published: existing?.published || false,
      updated_at: new Date().toISOString(),
    }
    if (availability && !['in_stock','out_of_stock','check_availability'].includes(availability)) return { row: index + 2, sku, product: null, issue: 'Availability must be in_stock, out_of_stock or check_availability.', mode: 'invalid' }
    return { row: index + 2, sku, product, issue: `${existing ? 'Existing SKU: non-empty values update; blank cells are preserved.' : 'New product: saved hidden.'}${hasPrice ? ' Imported price is a proposal and requires admin approval.' : ''}`, mode: existing ? 'update' : 'create', priceProvided:hasPrice, stockProvided }
  })
}

export function templateColumns() { return [...columns] }
export function categorySlug(category: string) { return slugish(category) }
