import * as XLSX from '@e965/xlsx'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const output = resolve('public/templates/bishop-products-import-template.xlsx')
mkdirSync(dirname(output), { recursive: true })
const workbook = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
  ['Bishop Technologies product import template'],
  ['Keep SKU unique. Empty cells do not clear existing information. New records are hidden until explicitly published.'],
  ['Availability: in_stock, out_of_stock, check_availability. Visibility: published, hidden.'],
  ['Do not add purchase costs, margins, supplier data or internal notes to this import.'],
]), 'Instructions')
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
  ['sku','product_name','brand','main_category','subcategory','description','selling_price_lkr','availability','stock_quantity','image_reference','warranty','website_visibility'],
  ['', '', '', '', '', '', '', 'check_availability', '', '', '', 'hidden'],
]), 'Products')
writeFileSync(output, XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }))
console.log(`Created ${output}`)
