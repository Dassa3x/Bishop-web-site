import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as XLSX from '@e965/xlsx'
import catalog from './fixtures/catalog-update-products.json' with { type: 'json' }
import { normaliseTrackingRef } from '../src/lib/tracking-model.ts'
import { previewProductImport } from '../src/lib/product-spreadsheet.ts'

const root = new URL('../', import.meta.url)

test('product import workbook contains the documented columns', async () => {
  const bytes = await readFile(new URL('public/templates/bishop-products-import-template.xlsx', root))
  const workbook = XLSX.read(bytes, { type: 'buffer' })
  assert.ok(workbook.SheetNames.includes('Products'))
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets.Products, { header: 1 })
  assert.deepEqual(rows[0], ['sku','product_name','brand','main_category','subcategory','description','selling_price_lkr','availability','stock_quantity','image_reference','warranty','website_visibility'])
})

test('catalog package has unique SKU records and leaves all proposed prices unapproved', () => {
  assert.equal(catalog.length, 76)
  assert.equal(new Set(catalog.map(row => row.sku)).size, 76)
  assert.equal(catalog.filter(row => row.priceLKR != null).length, 61)
  assert.equal(catalog.filter(row => row.priceLKR == null).length, 15)
  assert.ok(catalog.every(row => row.priceStatus === 'draft' || row.priceStatus === 'on_request'))
})

test('Supabase migration defines RLS, private tables and unlisted draft games', async () => {
  const sql = await readFile(new URL('supabase/migrations/20261215000100_bishop_website.sql', root), 'utf8')
  for (const table of ['profiles','categories','products','product_images','games','game_images','repair_jobs','repair_job_updates','software_projects','software_project_updates','warranties','website_settings','portfolio_projects','admin_activity_logs']) {
    assert.ok(sql.includes(`'${table}'`), `RLS migration loop includes ${table}`)
  }
  assert.match(sql, /alter table public\.%I enable row level security/)
  assert.match(sql, /create or replace view public\.public_catalog/)
  assert.match(sql, /create or replace function public\.track_repair/)
  assert.match(sql, /create or replace function public\.track_software_project/)
  assert.match(sql, /create or replace function public\.lookup_warranty/)
  assert.match(sql, /insert into public\.games\(slug,title,platform,is_published,license_note\)/)
  assert.match(sql, /'god-of-war-pc','God of War \(PC\)','PC',false/)
  assert.match(sql, /revoke all on public\.profiles, public\.products, public\.product_images/)
  assert.match(sql, /grant execute on function public\.track_repair\(text\), public\.track_software_project\(text\), public\.lookup_warranty\(text\) to anon, authenticated/)
})

test('spreadsheet imports keep prices proposed and do not invent exact inventory', async () => {
  const workbook=XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook,XLSX.utils.json_to_sheet([
    {sku:'NEW-PRICE',product_name:'Draft price item',selling_price_lkr:12500,availability:'check_availability'},
    {sku:'NEW-UNKNOWN',product_name:'Unknown inventory',availability:'check_availability'},
  ]),'Products')
  const bytes=XLSX.write(workbook,{type:'array',bookType:'xlsx'})
  const file=new File([bytes],'catalog.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
  const result=await previewProductImport(file,[])
  assert.equal(result[0].product?.priceStatus,'draft')
  assert.equal(result[0].priceProvided,true)
  assert.equal(result[0].product?.stock,-1)
  assert.equal(result[0].stockProvided,false)
  assert.equal(result[1].product?.priceLKR,null)
  assert.equal(result[1].product?.availability,'check_availability')
  assert.equal(result[1].product?.stock,-1)
})

test('secure Supabase tracking references normalize consistently, including generated long codes', () => {
  const repair='BT-'+('a1'.repeat(20))
  const software='SW-'+('9b'.repeat(20))
  const warranty='WR-'+('c2'.repeat(20))
  assert.equal(normaliseTrackingRef(repair),repair.toUpperCase())
  assert.equal(normaliseTrackingRef(software),software.toUpperCase())
  assert.equal(normaliseTrackingRef(warranty),warranty.toUpperCase())
})
