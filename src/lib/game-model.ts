import type { CatalogGame } from './supabase'

export function availabilityLabel(value: CatalogGame['availability']) {
  if (value === 'in_stock') return 'In Stock'
  if (value === 'out_of_stock') return 'Out of Stock'
  return 'Check Availability'
}

export function gamePrice(value: number | null) {
  return value == null ? 'Contact for Price' : `LKR ${new Intl.NumberFormat('en-LK').format(value)}`
}

export function whatsappGameLink(game: CatalogGame, phone: string) {
  const price = game.selling_price_lkr == null ? 'Contact for Price' : `LKR ${new Intl.NumberFormat('en-LK').format(game.selling_price_lkr)}`
  const text = `Hi Bishop Technologies, please confirm availability and legitimate license details for ${game.title} (PC). Listed price: ${price}. Reference: ${game.slug}.`
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
}
