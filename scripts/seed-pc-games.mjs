import { readFile } from 'node:fs/promises'

const games = JSON.parse(await readFile(new URL('./fixtures/bishop-pc-games.json', import.meta.url), 'utf8'))
if (games.length !== 19 || new Set(games.map(game => game.slug)).size !== 19) throw new Error('Expected exactly 19 unique inventory games.')
if (games.filter(game => game.selling_price_lkr === 100).length !== 15 || games.filter(game => game.selling_price_lkr === 250).length !== 4) throw new Error('Inventory price totals do not match the approved list.')
if (games.find(game => game.slug === 'need-for-speed-unbound-2022')?.is_published !== false) throw new Error('Need for Speed: Unbound must remain unpublished pending verification.')

const baseUrl = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim()
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
if (!baseUrl || !serviceKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in a trusted server-side environment. Never expose the service role key in VITE_* variables or browser code.')
  process.exitCode = 1
} else {
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/rest/v1/games?on_conflict=slug`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=minimal',
    },
    body: JSON.stringify(games),
  })
  if (!response.ok) throw new Error(`Supabase game seed failed (${response.status}): ${(await response.text()).slice(0, 600)}`)
  console.log('PC game seed complete: 19 inventory rows submitted; conflicts were left untouched. All rows are drafts pending manual verification and rights-cleared images.')
}
