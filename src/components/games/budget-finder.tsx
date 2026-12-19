import { useMemo, useState } from 'react'
import { PiggyBank, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import type { CatalogGame } from '../../lib/supabase'
import { useApp } from '../../lib/store'
import { moneyLkr, recommendForBudget, type BudgetRecommendation } from '../../lib/game-logic'
import { gamePriceLabel } from '../../lib/game-catalog'
import { GAME_CATEGORIES } from '../../lib/game-catalog'
import { useGamePack } from '../../lib/game-pack'

const BUDGET_STEPS = [100, 250, 500, 1000, 1500]

/**
 * "What's Your Gaming Budget?" — recommends real, eligible combinations at
 * published installation prices. No discounts are invented; totals are the
 * sum of the listed service charges.
 */
export function BudgetFinder({ games, onOpenGame }: { games: CatalogGame[]; onOpenGame?: (slug: string) => void }) {
  const { t } = useApp()
  const { toggle, isInPack } = useGamePack()
  const [budget, setBudget] = useState<number>(500)
  const [custom, setCustom] = useState('')
  const [genres, setGenres] = useState<string[]>([])
  const [storage, setStorage] = useState('')
  const [result, setResult] = useState<BudgetRecommendation | null>(null)
  const [excluded, setExcluded] = useState<string[]>([])

  const genresPresent = useMemo(
    () => GAME_CATEGORIES.filter(category => games.some(game => (game.categories || []).includes(category))),
    [games],
  )

  const run = () => {
    const pool = excluded.length ? games.filter(game => !excluded.includes(game.slug)) : games
    const filtered = storage.trim()
      ? pool.filter((game) => {
        const required = Number(game.minimum_requirements?.storage || 0)
        return !required || required <= Number(storage)
      })
      : pool
    setResult(recommendForBudget(filtered, budget, genres))
  }

  const replaceOne = (slug: string) => {
    if (!result) return
    const nextExcluded = [...excluded, slug]
    setExcluded(nextExcluded)
    const pool = games.filter(game => !nextExcluded.includes(game.slug))
    const filtered = storage.trim()
      ? pool.filter((game) => {
        const required = Number(game.minimum_requirements?.storage || 0)
        return !required || required <= Number(storage)
      })
      : pool
    setResult(recommendForBudget(filtered, budget, genres))
  }

  const applyBudget = (value: number | null) => {
    if (value && Number.isFinite(value) && value > 0) {
      setBudget(value)
      setCustom(String(value))
    }
  }

  return (
    <section id="budget-finder" className="scroll-mt-24 rounded-[24px] border border-line bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow"><PiggyBank size={13} /> {t('games.budgetTitle')}</p>
          <h2 className="mt-1.5 text-xl font-black sm:text-2xl">{t('games.budgetQuestion')}</h2>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-slate-body">
            Pick a budget and we will suggest combinations of installation services that fit inside it — at the real
            published prices.
          </p>
        </div>
        <span className="pill pill-mint">No hidden discounts · final price confirmed on WhatsApp</span>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        <div className="space-y-4">
          <div>
            <p className="label">Quick budget</p>
            <div className="flex flex-wrap gap-1.5">
              {BUDGET_STEPS.map((step) => (
                <button
                  key={step}
                  type="button"
                  aria-pressed={budget === step}
                  onClick={() => { setBudget(step); setCustom(String(step)); setExcluded([]) }}
                  className={`chip ${budget === step ? 'chip-active' : ''}`}
                >
                  {moneyLkr(step)}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={Boolean(custom) && !BUDGET_STEPS.includes(budget)}
                onClick={() => document.getElementById('custom-budget')?.focus()}
                className={`chip ${custom && !BUDGET_STEPS.includes(budget) ? 'chip-active' : ''}`}
              >
                Custom Budget
              </button>
            </div>
            <label className="sr-only" htmlFor="custom-budget">Custom budget in rupees</label>
            <input
              id="custom-budget"
              type="number"
              min={100}
              inputMode="numeric"
              className="field mt-2"
              placeholder="Enter your budget in LKR"
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
              onBlur={() => applyBudget(custom.trim() ? Number(custom) : null)}
            />
          </div>

          <div>
            <p className="label">Preferred genres (optional)</p>
            <div className="flex flex-wrap gap-1.5">
              {genresPresent.map((genre) => {
                const active = genres.includes(genre)
                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGenres(current => active ? current.filter(item => item !== genre) : [...current, genre])}
                    className={`chip ${active ? 'chip-active' : ''}`}
                  >
                    {genre}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="budget-storage">Available storage (GB, optional)</label>
            <input
              id="budget-storage"
              type="number"
              min={0}
              className="field"
              placeholder="e.g. 40"
              value={storage}
              onChange={(event) => setStorage(event.target.value)}
            />
            <p className="mt-1 text-[11px] text-muted">Titles without verified storage figures are still shown and flagged.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={run}>
              <Sparkles size={16} /> {t('games.recommend')}
            </button>
            {excluded.length > 0 && (
              <button type="button" className="btn btn-ghost" onClick={() => { setExcluded([]); run() }}>
                <RefreshCw size={15} /> Reset swaps
              </button>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-mist/70 p-4">
          {!result ? (
            <div className="grid h-full min-h-[220px] place-items-center px-4 text-center">
              <div>
                <PiggyBank size={30} className="mx-auto text-emerald-deep" />
                <p className="mt-3 text-sm font-semibold">Choose a budget to see combinations</p>
                <p className="mt-1 text-[12.5px] text-slate-body">Examples: {moneyLkr(500)} fits five classic installs, {moneyLkr(1000)} fits a mixed pack.</p>
              </div>
            </div>
          ) : result.selected.length === 0 ? (
            <div className="grid h-full min-h-[220px] place-items-center px-4 text-center">
              <div>
                <p className="text-sm font-semibold">Nothing fits {moneyLkr(budget)} yet.</p>
                <p className="mt-1 text-[12.5px] text-slate-body">The cheapest installation service is {moneyLkr(100)}. Raise the budget or clear genre filters.</p>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold">Recommended for {moneyLkr(budget)}</p>
                <span className="pill pill-ink">{result.selected.length} games</span>
              </div>
              <ul className="mt-3 space-y-2">
                {result.selected.map((game) => (
                  <li key={game.slug} className="flex items-center gap-2.5 rounded-xl bg-white p-2.5 text-sm shadow-sm">
                    {game.cover_url
                      ? <img src={game.cover_url} alt="" className="h-10 w-8 rounded object-cover" loading="lazy" />
                      : <span className="grid h-10 w-8 place-items-center rounded bg-mist text-[9px] text-muted">n/a</span>}
                    <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold hover:text-emerald-deep" onClick={() => onOpenGame?.(game.slug)}>
                      {game.title}
                    </button>
                    <span className="font-tabular text-[13px] font-bold">{gamePriceLabel(game.selling_price_lkr)}</span>
                    <button type="button" className="chip h-7 px-2 text-[11px]" onClick={() => replaceOne(game.slug)} title="Swap for another title">
                      <RefreshCw size={12} /> Swap
                    </button>
                    <button type="button" className="grid h-7 w-7 place-items-center rounded-full bg-mist text-muted hover:text-red-600" aria-label={`Remove ${game.title} from recommendation`} onClick={() => replaceOne(game.slug)}>
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-1.5 rounded-xl bg-white p-3 text-[13px] shadow-sm">
                <div className="flex justify-between"><span className="text-slate-body">Total service charge</span><b className="font-tabular text-emerald-deep">{moneyLkr(result.total)}</b></div>
                <div className="flex justify-between"><span className="text-slate-body">Remaining budget</span><b className="font-tabular">{moneyLkr(result.remaining)}</b></div>
                <div className="flex justify-between"><span className="text-slate-body">Known storage</span><b className="font-tabular">
                  {result.knownStorageGb > 0 ? `${result.knownStorageGb} GB` : 'not verified yet'}
                </b></div>
                {result.unknownStorage > 0 && (
                  <p className="text-[11.5px] text-muted">{result.unknownStorage} recommended title(s) have no verified storage figure yet.</p>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn btn-accent btn-sm flex-1" onClick={() => result.selected.forEach(game => { if (!isInPack(game.slug)) toggle(game) })}>
                  Add all to Game Pack
                </button>
                <button type="button" className="btn btn-quiet btn-sm" onClick={run}>
                  <RefreshCw size={14} /> Recalculate
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
