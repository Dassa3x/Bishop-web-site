import { useEffect, useMemo, useState } from 'react'
import { Backpack, Minus, Trash2, Wallet, X } from 'lucide-react'
import { useGamePack } from '../../lib/game-pack'
import { buildGamePackMessage, moneyLkr, waGameLink } from '../../lib/game-logic'
import { gamePriceLabel } from '../../lib/game-catalog'

/**
 * Floating Game Pack control: selection count, running total, verified-storage
 * subtotal (with an explicit unknown count), optional budget and the
 * WhatsApp hand-off. Selection persists in localStorage.
 */
export function GamePackDock({ onBrowse }: { onBrowse?: () => void }) {
  const { totals, games, clear, remove, budget, setBudget, slugs } = useGamePack()
  const [open, setOpen] = useState(false)
  const [budgetDraft, setBudgetDraft] = useState(budget ? String(budget) : '')

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open])

  const remaining = budget != null ? Math.max(0, budget - totals.totalPrice) : null
  const storageLine = useMemo(() => {
    if (totals.count === 0) return null
    if (totals.unknownStorage === 0) return `Known storage requirement: ${totals.knownStorageGb} GB`
    if (totals.knownStorageGb === 0) return `Storage not verified for all ${totals.unknownStorage} selected game(s)`
    return `Known storage: ${totals.knownStorageGb} GB · ${totals.unknownStorage} game(s) not verified yet`
  }, [totals])

  return (
    <>
      {slugs.length > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-[76px] right-3 z-40 flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-3 text-[13px] font-bold text-white shadow-[0_16px_34px_-14px_rgba(16,89,70,0.9)] transition hover:bg-emerald-800 active:scale-95 md:bottom-6 md:right-6"
          aria-haspopup="dialog"
        >
          <Backpack size={16} />
          Game Pack · {totals.count} · {moneyLkr(totals.totalPrice)}
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/55 p-3" role="dialog" aria-modal="true" aria-labelledby="game-pack-title">
          <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-line px-5 py-4">
              <div>
                <p className="eyebrow">Your selection</p>
                <h2 id="game-pack-title" className="mt-1 text-xl font-black">Build My Game Pack</h2>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close game pack" className="grid h-9 w-9 place-items-center rounded-full bg-mist">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {games.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-body">
                  Your pack is empty. Add games from the catalog to build an installation package.
                </p>
              ) : (
                <ol className="space-y-2">
                  {games.map((game, index) => (
                    <li key={game.slug} className="flex items-center gap-3 rounded-xl bg-mist p-2.5 text-sm">
                      <span className="font-tabular text-[11px] text-muted">{String(index + 1).padStart(2, '0')}</span>
                      {game.cover_url
                        ? <img src={game.cover_url} alt="" className="h-11 w-9 rounded object-cover" loading="lazy" />
                        : <span className="grid h-11 w-9 place-items-center rounded bg-white text-[10px] text-muted">n/a</span>}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{game.title}</span>
                        <span className="block text-[11px] text-muted">{game.release_year || 'PC'} · {game.price_tier === 'modern' ? 'Modern' : 'Classic'}</span>
                      </span>
                      <span className="font-tabular font-bold">{gamePriceLabel(game.selling_price_lkr)}</span>
                      <button type="button" onClick={() => remove(game.slug)} aria-label={`Remove ${game.title}`} className="grid h-8 w-8 place-items-center rounded-full bg-white text-muted hover:text-red-600">
                        <Minus size={14} />
                      </button>
                    </li>
                  ))}
                </ol>
              )}

              {games.length > 0 && (
                <div className="mt-4 space-y-2 rounded-2xl border border-line p-4 text-sm">
                  <div className="flex justify-between"><span className="text-slate-body">Total games</span><b className="font-tabular">{totals.count}</b></div>
                  <div className="flex justify-between"><span className="text-slate-body">Total installation</span><b className="font-tabular text-emerald-deep">{moneyLkr(totals.totalPrice)}</b></div>
                  {storageLine && <p className="rounded-lg bg-mist px-3 py-2 text-[12px] text-slate-body">{storageLine}</p>}

                  <div className="border-t border-line pt-3">
                    <label className="label" htmlFor="pack-budget">Your budget (optional)</label>
                    <div className="flex gap-2">
                      <input
                        id="pack-budget"
                        type="number"
                        min={0}
                        inputMode="numeric"
                        className="field min-h-10 py-1.5 text-sm"
                        placeholder="e.g. 500"
                        value={budgetDraft}
                        onChange={(event) => setBudgetDraft(event.target.value)}
                      />
                      <button type="button" className="btn btn-quiet btn-sm" onClick={() => {
                        const value = budgetDraft.trim() ? Number(budgetDraft) : null
                        setBudget(value && Number.isFinite(value) && value > 0 ? value : null)
                      }}>
                        <Wallet size={14} /> Set
                      </button>
                    </div>
                    {budget != null && (
                      <p className="mt-2 text-[12px]">
                        Budget {moneyLkr(budget)} ·{' '}
                        <b className={remaining === 0 ? 'text-emerald-deep' : 'text-ink'}>
                          {remaining === 0 ? 'fully used' : `${moneyLkr(remaining ?? 0)} remaining`}
                        </b>
                        {totals.totalPrice > budget && <span className="ml-1 font-semibold text-rose-600">· over budget by {moneyLkr(totals.totalPrice - budget)}</span>}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-line px-5 py-4">
              <a
                className="btn btn-whatsapp flex-1"
                href={waGameLink(buildGamePackMessage(games))}
                target="_blank"
                rel="noreferrer"
                aria-disabled={games.length === 0}
                onClick={(event) => { if (!games.length) event.preventDefault() }}
              >
                Send My Game Pack via WhatsApp
              </a>
              <button type="button" className="btn btn-ghost" onClick={() => { clear(); setOpen(false) }} disabled={!games.length}>
                <Trash2 size={15} /> Clear
              </button>
            </div>
            <p className="px-5 pb-4 text-[11px] text-muted">
              WhatsApp opens with a prepared draft — please review it and press Send. Availability is confirmed by our team.
            </p>
          </div>
        </div>
      )}
    </>
  )
}
