import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpDown,
  ChevronDown,
  LayoutList,
  PackageSearch,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { priceBandOf, stockState } from '../lib/format'
import type { PriceBand, StockFilter, StoreQuery } from '../lib/types'
import { Reveal } from '../components/layout'
import { WhatsAppIcon, waLink } from '../components/brand'
import { ProductCard } from '../components/store-card'
import type { DictKey } from '../lib/i18n'
import { availabilityLabel, gamePrice } from '../lib/game-model'

const stockOptions: { id: StockFilter; key: DictKey; label?: string }[] = [
  { id: 'any', key: 'store.stockAny' },
  { id: 'in', key: 'store.inStock' },
  { id: 'out', key: 'store.outStock' },
  { id: 'check', key: 'store.stockAny', label: 'Check Availability' },
]

const bandOptions: { id: PriceBand | 'any'; key: DictKey }[] = [
  { id: 'any', key: 'store.priceAny' },
  { id: 'under', key: 'store.priceUnder' },
  { id: 'mid', key: 'store.priceMid' },
  { id: 'high', key: 'store.priceHigh' },
  { id: 'top', key: 'store.priceTop' },
]

const sortOptions: { id: StoreQuery['sort']; key: DictKey }[] = [
  { id: 'new', key: 'store.sortNew' },
  { id: 'low', key: 'store.sortLow' },
  { id: 'high', key: 'store.sortHigh' },
  { id: 'name', key: 'store.sortName' },
]

const DEFAULT_QUERY: StoreQuery = { search: '', categories: [], band: 'any', stock: 'any', sort: 'new' }

type Panel = 'filters' | 'categories'

export default function StorePage() {
  const { t, products, games, loading } = useApp()
  const [query, setQuery] = useState<StoreQuery>(DEFAULT_QUERY)
  const [department, setDepartment] = useState('')
  const [openPanel, setOpenPanel] = useState<Panel | null>(null)

  const patch = (p: Partial<StoreQuery>) => setQuery((q) => ({ ...q, ...p }))

  const togglePanel = (p: Panel) => setOpenPanel((cur) => (cur === p ? null : p))
  const closePanel = () => setOpenPanel(null)

  const resetAll = () => { setQuery(DEFAULT_QUERY); setDepartment('') }
  const resetFilters = () => setQuery((q) => ({ ...q, categories: [], band: 'any', stock: 'any' }))

  const categorySelected = query.categories[0] ?? 'all'

  const selectCategory = (id: string) => {
    setQuery((q) => ({ ...q, categories: id === 'all' ? [] : [id] }))
    closePanel()
  }

  // close any open panel on outside click / Escape
  useEffect(() => {
    if (!openPanel) return
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (target?.closest?.('[data-panel-toggle]') || target?.closest?.('[data-panel]')) return
      closePanel()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePanel()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [openPanel])

  // lock body scroll behind the mobile sheet only
  useEffect(() => {
    if (openPanel !== 'filters') return
    if (!window.matchMedia('(max-width: 639px)').matches) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [openPanel])

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>()
    products.filter(p => !department || p.department === department).forEach((p) => map.set(p.category, (map.get(p.category) || 0) + 1))
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [products, department])

  const results = useMemo(() => {
    const q = query.search.trim().toLowerCase()
    const list = products.filter((p) => {
      if (department && p.department !== department) return false
      if (query.categories.length > 0 && !query.categories.includes(p.category)) return false
      if (query.band !== 'any' && (p.priceStatus === 'on_request' || priceBandOf(p.priceLKR ?? p.price) !== query.band)) return false
      if (query.stock !== 'any' && stockState(p) !== query.stock) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.name_si.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.detail || '').toLowerCase().includes(q)
      )
    })
    switch (query.sort) {
      case 'low': return [...list].sort((a, b) => (a.priceStatus === 'on_request' ? Infinity : a.priceLKR ?? a.price) - (b.priceStatus === 'on_request' ? Infinity : b.priceLKR ?? b.price))
      case 'high': return [...list].sort((a, b) => (b.priceStatus === 'on_request' ? -1 : b.priceLKR ?? b.price) - (a.priceStatus === 'on_request' ? -1 : a.priceLKR ?? a.price))
      case 'name': return [...list].sort((a, b) => a.name.localeCompare(b.name))
      default: return [...list].sort((a, b) => Number(b.featured) - Number(a.featured) || (a.updated_at < b.updated_at ? 1 : -1))
    }
  }, [products, query, department])

  const activeFilterCount =
    (query.categories.length > 0 ? 1 : 0) + (query.band !== 'any' ? 1 : 0) + (query.stock !== 'any' ? 1 : 0)

  const inStockCount = results.filter((p) => ['in', 'low'].includes(stockState(p))).length

  const sortLabel = t(sortOptions.find((o) => o.id === query.sort)?.key ?? 'store.sortNew')

  const bandLabel = bandOptions.find((o) => o.id === query.band)?.key
  const stockLabel = stockOptions.find((o) => o.id === query.stock)?.key

  const panelButtonClass = (active: boolean) =>
    `grid h-11 w-full place-items-center gap-1.5 rounded-[14px] border px-3 text-[12px] transition-colors active:scale-95 ${
      active
        ? 'border-ink bg-ink text-white'
        : 'border-line bg-white text-ink hover:border-line-strong'
    }`

  const categoryButtonLabel = categorySelected === 'all' ? t('store.allCategories') : categorySelected

  const filterPanel = (
    <div className="flex flex-col gap-4">
      {/* Availability */}
      <section>
        <p className="label">{t('store.availability')}</p>
        <div className="flex flex-wrap gap-1.5">
          {stockOptions.map((opt) => {
            const active = query.stock === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => patch({ stock: active ? 'any' : opt.id })}
                className="chip h-9 text-[12.5px]"
              >
                {opt.label || t(opt.key)}
              </button>
            )
          })}
        </div>
      </section>

      {/* Price */}
      <section>
        <p className="label">{t('store.price')}</p>
        <div className="flex flex-wrap gap-1.5">
          {bandOptions.map((opt) => {
            const active = query.band === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => patch({ band: active ? 'any' : opt.id })}
                className="chip h-9 text-[12.5px]"
              >
                {t(opt.key)}
              </button>
            )
          })}
        </div>
      </section>

      {/* Sort */}
      <section>
        <p className="label">{t('store.sort')}</p>
        <div className="flex flex-wrap gap-1.5">
          {sortOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={query.sort === opt.id}
              onClick={() => patch({ sort: opt.id })}
              className="chip h-9 text-[12.5px]"
            >
              {t(opt.key)}
            </button>
          ))}
        </div>
      </section>

      {/* Footer actions */}
      <div className="mt-1 flex gap-2 border-t border-line pt-4">
        <button type="button" onClick={resetAll} className="btn btn-ghost flex-1 py-2.5 text-[13px]">
          {t('store.reset')}
        </button>
        <button
          type="button"
          onClick={closePanel}
          className="btn btn-primary flex-1 py-2.5 text-[13px]"
        >
          {t('store.showResults', { n: results.length })}
        </button>
      </div>
    </div>
  )

  const categoryMenu = (
    <div className="flex flex-col p-1.5">
      <p className="px-3 pb-1.5 pt-2 text-[10px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 620 }}>
        {t('store.category')}
      </p>
      {[{ id: 'all', count: products.filter(p => !department || p.department === department).length } as { id: string; count: number }, ...categoryCounts.map(([id, count]) => ({ id, count }))].map(({ id, count }) => {
        const active = categorySelected === id
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => selectCategory(id)}
            className={`flex w-full items-center justify-between gap-2 rounded-[10px] px-3 py-2.5 text-left text-[13px] transition-colors ${
              active ? 'bg-ink text-white' : 'text-ink hover:bg-mist'
            }`}
            style={{ fontWeight: active ? 640 : 560 }}
          >
            <span className="truncate">{id === 'all' ? t('common.all') : id}</span>
            <span className={`font-tabular text-[10.5px] ${active ? 'text-white/60' : 'text-muted'}`}>{count}</span>
          </button>
        )
      })}
    </div>
  )

  return (
    <div className="page-enter">
      <section className="relative overflow-hidden border-b border-line bg-white">
        <div className="pointer-events-none absolute inset-0 circuit circuit-fade opacity-70" aria-hidden="true" />
        <div className="wrap relative pb-7 pt-9 sm:pb-10 sm:pt-14">
          <div className="max-w-[600px]">
            <p className="eyebrow">{t('store.stockNote')}</p>
            <h1 className="mt-3 text-[30px] leading-[1.06] sm:text-[42px]">{t('store.pageTitle')}</h1>
            <p className="mt-3 text-[15.5px] leading-relaxed text-slate-body">{t('store.pageLead')}</p>
          </div>
        </div>
      </section>

      <div className="sticky top-[66px] z-30 border-b border-line bg-white/90 glass sm:top-[74px]">
        <div className="wrap py-3">
          <div className="mb-2 flex gap-2 overflow-x-auto" role="tablist" aria-label="Product departments">
            {[['', 'All departments'], ['Mobile Accessories', 'Mobile Accessories'], ['Computer & Laptop Accessories', 'Computer & Laptop Accessories']].map(([id, label]) => (
              <button key={id || 'all'} type="button" role="tab" aria-selected={department === id} onClick={() => { setDepartment(id); patch({ categories: [] }) }} className={'shrink-0 rounded-full border px-3 py-2 text-xs font-semibold transition ' + (department === id ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink')}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
            {/* search */}
            <div className="relative min-w-0 flex-1">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={query.search}
                onChange={(e) => patch({ search: e.target.value })}
                placeholder={t('store.searchPlaceholder')}
                aria-label={t('store.searchPlaceholder')}
                className="field pl-10 pr-9 text-[13.5px]"
                style={{ minHeight: 44 }}
              />
              {query.search && (
                <button
                  type="button"
                  onClick={() => patch({ search: '' })}
                  className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full bg-mist text-muted"
                  aria-label={t('common.clear')}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-[1fr_1.4fr] items-center gap-2 sm:flex sm:items-center sm:gap-2">
            {/* filters button + desktop popover */}
            <div className="relative shrink-0">
              <button
                type="button"
                data-panel-toggle="filters"
                onClick={() => togglePanel('filters')}
                aria-expanded={openPanel === 'filters'}
                aria-controls="store-filter-panel"
                className={panelButtonClass(openPanel === 'filters')}
                style={{ fontWeight: 620 }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal size={15} />
                  <span>{t('store.filters')}</span>
                  {activeFilterCount > 0 && (
                    <span className="grid h-4 min-w-4 place-items-center rounded-full bg-emerald-bright px-1 text-[9px] text-white" style={{ fontWeight: 700 }}>
                      {activeFilterCount}
                    </span>
                  )}
                </span>
              </button>

              {openPanel === 'filters' && (
                <div
                  id="store-filter-panel"
                  data-panel="filters"
                  className="absolute right-0 top-[calc(100%+10px)] hidden max-h-[72vh] w-[min(88vw,360px)] overflow-y-auto rounded-2xl border border-line bg-white p-5 shadow-[0_24px_60px_-20px_rgba(19,34,31,0.35)] sm:block"
                >
                  {filterPanel}
                </div>
              )}
            </div>

            {/* categories dropdown (single select) */}
            <div className="relative shrink-0">
              <button
                type="button"
                data-panel-toggle="categories"
                onClick={() => togglePanel('categories')}
                aria-expanded={openPanel === 'categories'}
                aria-controls="store-category-panel"
                className={panelButtonClass(openPanel === 'categories')}
                style={{ fontWeight: 620 }}
              >
                <span className="inline-flex max-w-[108px] items-center gap-1.5 sm:max-w-[168px]">
                  <LayoutList size={15} className="shrink-0" />
                  <span className="truncate">{categoryButtonLabel}</span>
                  <ChevronDown size={12} className="shrink-0 opacity-60" />
                </span>
              </button>

              {openPanel === 'categories' && (
                <div
                  id="store-category-panel"
                  data-panel="categories"
                  className="absolute right-0 top-[calc(100%+10px)] max-h-[70vh] w-[min(84vw,320px)] overflow-y-auto rounded-2xl border border-line bg-white py-1.5 shadow-[0_24px_60px_-20px_rgba(19,34,31,0.35)]"
                >
                  {categoryMenu}
                </div>
              )}
            </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-mist/40 pb-14 pt-5 sm:pb-20">
        <div className="wrap">
          {/* active filter pills — one aligned row */}
          {activeFilterCount > 0 && (
            <div className="mb-3.5 flex flex-wrap items-center gap-1.5">
              {categorySelected !== 'all' && (
                <button
                  type="button"
                  onClick={() => selectCategory('all')}
                  className="pill pill-ink cursor-pointer transition hover:opacity-70"
                  title={t('common.clear')}
                >
                  {categorySelected}
                  <X size={10} />
                </button>
              )}
              {query.band !== 'any' && bandLabel && (
                <button
                  type="button"
                  onClick={() => patch({ band: 'any' })}
                  className="pill pill-ink cursor-pointer transition hover:opacity-70"
                  title={t('common.clear')}
                >
                  {t(bandLabel)}
                  <X size={10} />
                </button>
              )}
              {query.stock !== 'any' && stockLabel && (
                <button
                  type="button"
                  onClick={() => patch({ stock: 'any' })}
                  className="pill pill-ink cursor-pointer transition hover:opacity-70"
                  title={t('common.clear')}
                >
                  {t(stockLabel)}
                  <X size={10} />
                </button>
              )}
              <button
                type="button"
                onClick={resetFilters}
                className="ml-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-deep transition hover:underline"
              >
                <RotateCcw size={10} />
                {t('store.reset')}
              </button>
            </div>
          )}

          <div className="mb-3.5 flex items-center justify-between gap-2">
            <p className="text-[12px] text-slate-body" style={{ fontWeight: 600 }}>
              {t('store.itemCount', { n: results.length })}
              <span className="text-muted"> · {inStockCount} {t('store.inStock').toLowerCase()}</span>
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] text-muted">
              <ArrowUpDown size={11} />
              {sortLabel}
            </span>
          </div>

          {loading && products.length === 0 ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="card overflow-hidden">
                  <div className="aspect-[4/3] animate-pulse bg-mist" />
                  <div className="space-y-2 p-3.5">
                    <div className="h-2.5 w-1/3 animate-pulse rounded bg-mist" />
                    <div className="h-3.5 w-full animate-pulse rounded bg-mist" />
                    <div className="h-5 w-1/2 animate-pulse rounded bg-mist" />
                  </div>
                </div>
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-[22px] border border-line bg-white px-5 py-14 text-center">
              <PackageSearch size={26} className="mx-auto text-muted/60" />
              <h2 className="mt-3 text-[17px]">{t('store.emptyTitle')}</h2>
              <p className="mt-1.5 text-[14px] text-slate-body">{t('store.emptyBody')}</p>
              <button type="button" onClick={resetAll} className="btn btn-quiet btn-sm mt-4">
                {t('store.reset')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {results.map((product, i) => (
                <Reveal key={product.id} delay={Math.min(i * 35, 280)}>
                  <ProductCard product={product} />
                </Reveal>
              ))}
            </div>
          )}

          <section aria-labelledby="pc-games-heading" className="mt-14 border-t border-line pt-9">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow">PC Games</p>
                <h2 id="pc-games-heading" className="mt-2 text-[24px] sm:text-[30px]">All Games</h2>
                <p className="mt-1 text-[13px] text-slate-body">Legitimate licenses and availability are confirmed individually. Unreviewed listings stay private.</p>
              </div>
              <span className="pill">{games.length} {games.length === 1 ? 'game' : 'games'}</span>
            </div>
            {games.length ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {games.map(game => {
                  const inquiry = `Hi Bishop Technologies, please confirm availability and legitimate license details for ${game.title} (PC). Listed price: ${gamePrice(game.selling_price_lkr)}. Reference: ${game.slug}.`
                  return <article key={game.id} className="card card-hover flex min-w-0 flex-col overflow-hidden">
                    <div className="aspect-[3/4] bg-mist">
                      {game.cover_url ? <img src={game.cover_url} alt={`${game.title} official game cover`} loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center px-5 text-center text-sm font-semibold text-muted">Cover pending image rights review</div>}
                    </div>
                    <div className="flex flex-1 flex-col p-3.5">
                      <p className="text-[10px] uppercase tracking-wider text-muted">{game.platform} · {availabilityLabel(game.availability)}</p>
                      <h3 className="mt-1.5 line-clamp-2 min-h-10 text-[15px] font-semibold">{game.title}</h3>
                      <p className="mt-2 text-sm font-bold">{gamePrice(game.selling_price_lkr)}</p>
                      <details className="mt-3 text-xs text-slate-body">
                        <summary className="cursor-pointer font-semibold text-emerald-deep">View Details</summary>
                        <div className="mt-2 space-y-1.5">
                          {game.release_year && <p>Release year: {game.release_year}</p>}
                          {(game.developer || game.publisher) && <p>{[game.developer, game.publisher].filter(Boolean).join(' · ')}</p>}
                          <p>{game.description || game.license_note}</p>
                          {Object.keys(game.minimum_requirements ?? {}).length > 0 && <p>Minimum requirements: {Object.entries(game.minimum_requirements).map(([k,v]) => `${k}: ${v}`).join(' · ')}</p>}
                          {Object.keys(game.recommended_requirements ?? {}).length > 0 && <p>Recommended requirements: {Object.entries(game.recommended_requirements).map(([k,v]) => `${k}: ${v}`).join(' · ')}</p>}
                          {game.screenshot_urls?.length ? <div className="flex gap-2 overflow-x-auto">{game.screenshot_urls.map((src,index)=><img key={src} src={src} alt={`${game.title} screenshot ${index+1}`} loading="lazy" className="h-16 rounded border object-cover" />)}</div> : null}
                        </div>
                      </details>
                      <a href={waLink(inquiry)} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp mt-3 min-h-10 justify-center text-xs"><WhatsAppIcon size={14} />WhatsApp Inquiry</a>
                    </div>
                  </article>
                })}
              </div>
            ) : <p className="rounded-2xl border border-dashed border-line-strong bg-white px-5 py-8 text-center text-sm text-slate-body">No reviewed game listings are published yet. Please contact us to ask about licensed PC games.</p>}
          </section>

          <div className="mt-8 overflow-hidden rounded-[22px] gradient-ink px-5 py-6 text-white sm:px-8 sm:py-8">
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="pointer-events-none absolute inset-0 circuit-light opacity-25" aria-hidden="true" />
              <div className="relative">
                <h2 className="text-[19px] leading-snug sm:text-[23px]">{t('cta.title')}</h2>
                <p className="mt-1.5 max-w-[460px] text-[14px] leading-relaxed text-white/60 sm:text-[12.5px]">{t('store.stockNote')}</p>
              </div>
              <a href={waLink(t('cta.button'))} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp relative shrink-0">
                <WhatsAppIcon size={17} />
                {t('cta.button')}
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* mobile filter sheet (filters only) */}
      <div className={`fixed inset-0 z-[60] sm:hidden ${openPanel === 'filters' ? '' : 'pointer-events-none'}`} aria-hidden={openPanel !== 'filters'}>
        <div
          onClick={closePanel}
          className={`absolute inset-0 bg-ink/45 transition-opacity duration-300 ${openPanel === 'filters' ? 'opacity-100' : 'opacity-0'}`}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('store.filters')}
          data-panel="filters"
          className={`absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-[24px] bg-white p-5 pb-8 transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            openPanel === 'filters' ? 'translate-y-0' : 'translate-y-full'
          }`}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px]">{t('store.filters')}</h2>
            <button
              type="button"
              onClick={closePanel}
              className="grid h-9 w-9 place-items-center rounded-full bg-mist"
              aria-label={t('common.close')}
            >
              <X size={16} />
            </button>
          </div>
          {filterPanel}
        </div>
      </div>
    </div>
  )
}
