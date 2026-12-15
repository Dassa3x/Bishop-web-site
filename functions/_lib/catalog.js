/**
 * Postgres catalog -> existing website API shapes, plus staff product input
 * validation. Kept dependency-free so it can be shared by Cloudflare Pages
 * Functions, the Vite dev adapter and Node tests.
 */
import { storagePublicUrl } from './supabase-rest.js'

export class ProductInputError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ProductInputError'
  }
}

export const AVAILABILITY_VALUES = ['in_stock', 'out_of_stock', 'check_availability']

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_PRICE = 9_999_999_999.99
const MAX_STOCK = 2_147_483_647

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

/* ------------------------------ public views ------------------------------ */

export function mapPublicCatalog(rows, productImages, baseUrl) {
  const primaryImage = new Map()
  const allImages = new Map()
  for (const image of productImages || []) {
    const previous = primaryImage.get(image.product_id)
    if (!previous || image.is_primary) {
      primaryImage.set(image.product_id, { path: image.storage_path, alt: image.alt_text })
    }
    const fullUrl = storagePublicUrl(baseUrl, 'product-images', image.storage_path)
    if (fullUrl) {
      const list = allImages.get(image.product_id) || []
      list.push(fullUrl)
      allImages.set(image.product_id, list)
    }
  }
  return (rows || []).map((row) => {
    const image = primaryImage.get(row.id)
    const specs = Object.entries(row.specifications || {})
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join(' · ')
    return {
      id: row.id,
      name: row.name,
      name_si: '',
      sku: row.sku,
      category: row.subcategory || row.category_name || 'Accessories',
      brand: row.brand || '',
      price: row.selling_price_lkr ?? 0,
      priceLKR: row.selling_price_lkr,
      priceStatus: row.selling_price_lkr == null ? 'on_request' : 'approved',
      // Only the coarse public availability is exposed, never exact stock quantity.
      stock: row.availability === 'in_stock' ? 1 : row.availability === 'out_of_stock' ? 0 : -1,
      availability: row.availability,
      department: row.department === 'mobile' ? 'Mobile Accessories' : 'Computer & Laptop Accessories',
      detail: [row.description, specs].filter(Boolean).join('\n'),
      image_url: storagePublicUrl(baseUrl, 'product-images', image?.path),
      image_urls: allImages.get(row.id) || [],
      imageAlt: image?.alt || row.name,
      warranty: row.warranty || '',
      featured: row.is_featured,
      published: true,
      updated_at: row.updated_at,
    }
  })
}

export function mapPublicGames(gameRows, gameImageRows, baseUrl) {
  const covers = new Map()
  const screenshots = new Map()
  for (const image of gameImageRows || []) {
    if (image.image_kind === 'cover' && !covers.has(image.game_id)) covers.set(image.game_id, image.storage_path)
    if (image.image_kind === 'screenshot') {
      const list = screenshots.get(image.game_id) || []
      const url = storagePublicUrl(baseUrl, 'game-screenshots', image.storage_path)
      if (url) list.push(url)
      screenshots.set(image.game_id, list)
    }
  }
  return (gameRows || []).map((row) => ({
    ...row,
    cover_url: storagePublicUrl(baseUrl, 'game-covers', covers.get(row.id)),
    screenshot_urls: screenshots.get(row.id) || [],
  }))
}

export function mapPublicProjects(rows) {
  return (rows || []).map((row) => ({
    id: row.id,
    title: row.title,
    title_si: '',
    client: '',
    summary: row.summary || '',
    summary_si: '',
    tags: row.tags || [],
    year: row.year,
    url: row.url,
    gradient: row.gradient,
    published: true,
    sort: row.sort_order,
  }))
}

export function mapPublicPulse(stats) {
  if (!stats || typeof stats !== 'object') return null
  return {
    repairsOpen: Number(stats.repairsOpen) || 0,
    buildsOpen: Number(stats.buildsOpen) || 0,
    doneThisWeek: Number(stats.doneThisWeek) || 0,
    updatedAt: String(stats.updatedAt || ''),
  }
}

/* --------------------------- staff product input -------------------------- */

const cleanedString = (value, max, label, { nullable = false, required = false } = {}) => {
  if (value === null || value === undefined) {
    if (required) throw new ProductInputError(`Enter a valid ${label}.`)
    return nullable ? null : ''
  }
  if (typeof value !== 'string') throw new ProductInputError(`Enter a valid ${label}.`)
  const trimmed = value.trim()
  if (required && !trimmed) throw new ProductInputError(`Enter a valid ${label}.`)
  if (trimmed.length > max) throw new ProductInputError(`Enter a valid ${label}.`)
  if (nullable && !trimmed) return null
  return trimmed
}

const cleanedPrice = (value, label) => {
  if (value === null || value === undefined || value === '') return null
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number) || number < 0 || number > MAX_PRICE) {
    throw new ProductInputError(`Enter a valid ${label}.`)
  }
  return number
}

const cleanedStock = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(number) || number < 0 || number > MAX_STOCK) {
    throw new ProductInputError('Private stock must be a whole non-negative number.')
  }
  return number
}

const cleanedBoolean = (value, label) => {
  if (typeof value !== 'boolean') throw new ProductInputError(`Enter a valid ${label} value.`)
  return value
}

const cleanedSpecifications = (value) => {
  if (value === null || value === undefined || value === '') return {}
  let parsed = value
  if (typeof value === 'string') {
    try { parsed = JSON.parse(value) } catch { throw new ProductInputError('Specifications must be valid JSON.') }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ProductInputError('Specifications must be a JSON object.')
  }
  if (JSON.stringify(parsed).length > 16_000) throw new ProductInputError('Specifications are too large.')
  return parsed
}

/**
 * Normalises only the product columns present in `input`. Unknown/system keys
 * (id, created_at, updated_at, etc.) are ignored so they can never be
 * overwritten through the API.
 */
export function normalizeProductInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ProductInputError('The request contains invalid data.')
  }
  const has = (key) => Object.prototype.hasOwnProperty.call(input, key) && input[key] !== undefined
  const out = {}
  if (has('sku')) out.sku = cleanedString(input.sku, 80, 'SKU', { required: true })
  if (has('name')) out.name = cleanedString(input.name, 200, 'product name', { required: true })
  if (has('brand')) out.brand = cleanedString(input.brand, 120, 'brand', { nullable: true })
  if (has('category_id')) {
    const raw = input.category_id
    if (raw === null || raw === undefined || raw === '') out.category_id = null
    else if (isValidUuid(raw)) out.category_id = raw
    else throw new ProductInputError('Select a valid category.')
  }
  if (has('subcategory')) out.subcategory = cleanedString(input.subcategory, 120, 'subcategory', { nullable: true })
  if (has('description')) {
    if (input.description !== null && typeof input.description !== 'string') throw new ProductInputError('Enter valid product details.')
    const description = typeof input.description === 'string' ? input.description : ''
    if (description.length > 8000) throw new ProductInputError('Enter valid product details.')
    out.description = description
  }
  if (has('specifications')) out.specifications = cleanedSpecifications(input.specifications)
  if (has('selling_price_lkr')) out.selling_price_lkr = cleanedPrice(input.selling_price_lkr, 'selling price')
  if (has('proposed_price_lkr')) out.proposed_price_lkr = cleanedPrice(input.proposed_price_lkr, 'proposed price')
  if (has('price_approved')) out.price_approved = cleanedBoolean(input.price_approved, 'price approval')
  if (has('stock_quantity')) out.stock_quantity = cleanedStock(input.stock_quantity)
  if (has('availability')) {
    if (!AVAILABILITY_VALUES.includes(input.availability)) {
      throw new ProductInputError('Availability must be in_stock, out_of_stock or check_availability.')
    }
    out.availability = input.availability
  }
  if (has('warranty')) out.warranty = cleanedString(input.warranty, 160, 'warranty', { nullable: true })
  if (has('is_featured')) out.is_featured = cleanedBoolean(input.is_featured, 'featured')
  if (has('is_published')) out.is_published = cleanedBoolean(input.is_published, 'publication')
  if (has('is_archived')) out.is_archived = cleanedBoolean(input.is_archived, 'archive')
  if (has('internal_notes')) out.internal_notes = cleanedString(input.internal_notes, 6000, 'internal notes', { nullable: true })
  return out
}

/**
 * New products always start unpublished and unarchived, regardless of what the
 * caller sent. Publication is a separate update action.
 */
export function createProductPayload(input) {
  const normalized = normalizeProductInput(input)
  if (!normalized.sku) throw new ProductInputError('Enter a valid SKU.')
  if (!normalized.name) throw new ProductInputError('Enter a valid product name.')
  return {
    sku: normalized.sku,
    name: normalized.name,
    brand: normalized.brand ?? null,
    category_id: normalized.category_id ?? null,
    subcategory: normalized.subcategory ?? null,
    description: normalized.description ?? '',
    specifications: normalized.specifications ?? {},
    selling_price_lkr: normalized.selling_price_lkr ?? null,
    proposed_price_lkr: normalized.proposed_price_lkr ?? null,
    price_approved: normalized.price_approved ?? false,
    stock_quantity: normalized.stock_quantity ?? null,
    availability: normalized.availability ?? 'check_availability',
    warranty: normalized.warranty ?? null,
    is_featured: normalized.is_featured ?? false,
    is_published: false,
    is_archived: false,
    internal_notes: normalized.internal_notes ?? null,
  }
}

/**
 * Returns only the validated columns to patch. Values not present in the body
 * preserve the existing product row (SKU, price, stock and publication state
 * stay stable unless explicitly changed).
 */
export function updateProductPayload(input, existing) {
  const patch = normalizeProductInput(input)
  if (patch.sku !== undefined && !patch.sku) throw new ProductInputError('Enter a valid SKU.')
  if (patch.name !== undefined && !patch.name) throw new ProductInputError('Enter a valid product name.')
  if (!existing || typeof existing !== 'object') throw new ProductInputError('This product no longer exists.')
  return patch
}
