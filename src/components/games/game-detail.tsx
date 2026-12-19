import { useEffect, useState } from 'react'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Expand, Gamepad2, Heart, MonitorSmartphone, Share2, X } from 'lucide-react'
import type { CatalogGame } from '../../lib/supabase'
import { gameAvailabilityLabel, waGameLink, buildGamePackMessage, moneyLkr } from '../../lib/game-logic'
import { gamePriceLabel } from '../../lib/game-catalog'
import { useGamePack } from '../../lib/game-pack'
import { useApp } from '../../lib/store'
import { GameCard } from './game-card'
import { WhatsAppIcon } from '../brand'

const REQUIREMENT_ROWS: [string, string[]][] = [
  ['Operating System', ['operating_system', 'os']],
  ['Processor', ['processor', 'cpu']],
  ['Memory', ['memory', 'ram']],
  ['Graphics', ['graphics', 'gpu', 'video_card']],
  ['DirectX', ['directx']],
  ['Storage', ['storage', 'disk_space', 'hard_drive']],
]

function requirementValue(source: Record<string, string> | undefined, keys: string[]): string {
  if (!source) return ''
  for (const key of keys) {
    const value = source[key]
    if (value && String(value).trim()) return String(value).trim()
  }
  return ''
}

export function GameDetail({ game, related }: { game: CatalogGame; related: CatalogGame[] }) {
  const { navigate } = useApp()
  const { isInPack, isWished, toggle, toggleWishlist } = useGamePack()
  const images = [game.cover_url, ...(game.screenshot_urls || [])].filter((item): item is string => Boolean(item))
  const [active, setActive] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const [shareNote, setShareNote] = useState('')
  const inPack = isInPack(game.slug)
  const wished = isWished(game.slug)

  useEffect(() => { setActive(0) }, [game.slug])

  useEffect(() => {
    if (!fullscreen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFullscreen(false)
      if (event.key === 'ArrowRight') setActive(index => (index + 1) % Math.max(images.length, 1))
      if (event.key === 'ArrowLeft') setActive(index => (index - 1 + images.length) % Math.max(images.length, 1))
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [fullscreen, images.length])

  // Basic swipe support for the gallery on touch devices.
  const [touchX, setTouchX] = useState<number | null>(null)
  const onTouchStart = (event: React.TouchEvent) => setTouchX(event.changedTouches[0].clientX)
  const onTouchEnd = (event: React.TouchEvent) => {
    if (touchX == null) return
    const delta = event.changedTouches[0].clientX - touchX
    if (Math.abs(delta) > 42 && images.length > 1) {
      setActive(index => (delta < 0 ? index + 1 : index - 1 + images.length) % images.length)
    }
    setTouchX(null)
  }

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${game.title} · Bishop Technologies`, url: location.href })
      else {
        await navigator.clipboard.writeText(location.href)
        setShareNote('Link copied')
        window.setTimeout(() => setShareNote(''), 2000)
      }
    } catch { /* user dismissed the share sheet */ }
  }

  const inquire = waGameLink(
    `Hello Bishop Technologies, please confirm availability and PC compatibility for ${game.title}${game.release_year ? ` (${game.release_year})` : ''}. Installation service price: ${gamePriceLabel(game.selling_price_lkr)}.`,
  )

  const cover = images[active]

  return (
    <div className="pb-4">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted">
        <button onClick={() => navigate('/')} className="hover:text-emerald-deep">Home</button>
        <ChevronRight size={12} />
        <button onClick={() => navigate('/store')} className="hover:text-emerald-deep">Store</button>
        <ChevronRight size={12} />
        <button onClick={() => navigate('/store/games')} className="hover:text-emerald-deep">PC Games</button>
        <ChevronRight size={12} />
        <span className="font-semibold text-slate-900">{game.title}</span>
      </nav>

      <button type="button" onClick={() => navigate('/store/games')} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-deep">
        <ArrowLeft size={16} /> Back to PC Games
      </button>

      <div className="grid gap-7 lg:grid-cols-[1.05fr_1fr]">
        {/* Gallery */}
        <div>
          <div
            className="relative overflow-hidden rounded-[22px] bg-[#0f1a24] shadow-[0_24px_60px_-38px_rgba(15,26,36,0.9)]"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {cover ? (
              <img
                src={cover}
                alt={`${game.title} ${active === 0 ? 'cover artwork' : `screenshot ${active}`}`}
                className="aspect-[4/3] w-full object-cover"
                decoding="async"
              />
            ) : (
              <div className="grid aspect-[4/3] place-items-center gap-2 text-white/60">
                <Gamepad2 size={40} className="mx-auto" />
                <p className="text-xs">Artwork awaiting rights review</p>
              </div>
            )}
            <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur-sm">
              {active + 1} / {Math.max(images.length, 1)}
            </span>
            {images.length > 1 && (
              <>
                <button type="button" aria-label="Previous image" onClick={() => setActive(index => (index - 1 + images.length) % images.length)} className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65">
                  <ChevronLeft size={18} />
                </button>
                <button type="button" aria-label="Next image" onClick={() => setActive(index => (index + 1) % images.length)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65">
                  <ChevronRight size={18} />
                </button>
              </>
            )}
            {cover && (
              <button type="button" onClick={() => setFullscreen(true)} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65" aria-label="View fullscreen">
                <Expand size={16} />
              </button>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {images.map((image, index) => (
                <button
                  key={image + index}
                  type="button"
                  onClick={() => setActive(index)}
                  aria-label={`Show image ${index + 1}`}
                  aria-pressed={active === index}
                  className={`overflow-hidden rounded-xl border-2 transition ${active === index ? 'border-emerald-500' : 'border-transparent hover:border-line-strong'}`}
                >
                  <img src={image} alt={`${game.title} thumbnail ${index + 1}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                </button>
              ))}
            </div>
          )}
          <p className="mt-2 text-[11px] text-muted">
            {images.length} of 4 catalog images shown{images.length < 4 ? ` · ${4 - images.length} still to be added by the team` : ''}
          </p>
        </div>

        {/* Facts */}
        <div className="min-w-0">
          <p className="eyebrow">{game.series || 'PC Game'} · {game.release_year || 'Release year unverified'}</p>
          <h1 className="mt-2 text-[27px] font-black leading-tight sm:text-4xl">{game.title}</h1>
          <p className="mt-2.5 text-sm text-slate-body">
            {(game.categories || []).join(' · ') || 'Category not verified'} · {game.platform}
            {game.developer ? ` · ${game.developer}` : ''}
            {game.publisher ? ` · ${game.publisher}` : ''}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="text-2xl font-black text-emerald-deep">{gamePriceLabel(game.selling_price_lkr)}</p>
            <span className="pill pill-mint">Installation service only</span>
            <span className="pill pill-ink">{gameAvailabilityLabel(game)}</span>
          </div>
          <p className="mt-1.5 text-[11.5px] text-muted">Game licence is not included — you bring your own legitimate copy.</p>

          <p className="mt-4 text-sm leading-6 text-slate-body">
            {game.description?.trim() || 'Description is being verified by the Bishop Technologies team.'}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className={`btn ${inPack ? 'btn-primary' : 'btn-accent'}`} onClick={() => toggle(game)}>
              {inPack ? <Check size={16} /> : <span>＋</span>} {inPack ? 'Added to Game Pack' : 'Add to Game Pack'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => navigate('/store/games#pc-check')}>
              <MonitorSmartphone size={16} /> Check My PC
            </button>
            <a className="btn btn-whatsapp" href={inquire} target="_blank" rel="noreferrer">
              <WhatsAppIcon size={16} /> WhatsApp Inquiry
            </a>
            <button type="button" className="btn btn-ghost" onClick={() => void share()}>
              <Share2 size={15} /> {shareNote || 'Share'}
            </button>
            <button type="button" className={`btn btn-ghost ${wished ? 'border-rose-300 text-rose-600' : ''}`} onClick={() => toggleWishlist(game.slug)} aria-pressed={wished}>
              <Heart size={15} fill={wished ? 'currentColor' : 'none'} /> {wished ? 'Wishlisted' : 'Wishlist'}
            </button>
          </div>

          <div className="mt-6 rounded-2xl border border-line bg-mist/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-bold">Add to your installation pack</h2>
              <span className="pill pill-mint">{moneyLkr(Number(game.selling_price_lkr || 0))}</span>
            </div>
            <p className="mt-1.5 text-[12.5px] leading-5 text-slate-body">
              Select several titles and send one WhatsApp message with the full list and the total service charge.
            </p>
            <button type="button" className="btn btn-quiet btn-sm mt-3" onClick={() => navigate('/store/games')}>
              Browse more games
            </button>
          </div>

          <h2 className="mt-7 text-lg font-bold">System requirements</h2>
          <p className="mt-1 text-[11.5px] text-muted">
            {game.requirements_verified ? 'Verified against the official PC specification.' : 'Not verified yet — shown as “Not verified” until the team records the official figures.'}
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {([['Minimum', game.minimum_requirements], ['Recommended', game.recommended_requirements]] as const).map(([label, info]) => (
              <div key={label} className="rounded-2xl border border-line bg-white p-4">
                <h3 className="text-sm font-bold">{label}</h3>
                <dl className="mt-3 space-y-2 text-[12.5px]">
                  {REQUIREMENT_ROWS.map(([title, keys]) => {
                    const value = requirementValue(info as Record<string, string>, keys)
                    return (
                      <div key={title} className="flex justify-between gap-3">
                        <dt className="text-muted">{title}</dt>
                        <dd className={`text-right font-medium ${value ? '' : 'italic text-muted/70'}`}>{value || 'Not verified'}</dd>
                      </div>
                    )
                  })}
                </dl>
              </div>
            ))}
          </div>

          {game.license_note && (
            <p className="mt-4 rounded-xl bg-white p-3 text-[11.5px] leading-5 text-muted border border-line">{game.license_note}</p>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-10" aria-labelledby="related-heading">
          <div className="mb-3.5 flex items-end justify-between">
            <div>
              <p className="eyebrow">Keep exploring</p>
              <h2 id="related-heading" className="mt-1 text-xl font-bold">Related games</h2>
            </div>
            <button type="button" className="text-xs font-semibold text-emerald-deep hover:underline" onClick={() => navigate('/store/games')}>
              View all
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {related.map(item => <GameCard key={item.slug} game={item} compact />)}
          </div>
        </section>
      )}

      {fullscreen && cover && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/90 p-3" role="dialog" aria-modal="true" aria-label={`${game.title} image preview`} onClick={() => setFullscreen(false)}>
          <button type="button" aria-label="Close fullscreen" className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
            <X size={20} />
          </button>
          <img
            src={cover}
            alt={`${game.title} fullscreen preview`}
            className="max-h-[86vh] max-w-full rounded-lg object-contain"
            onClick={(event) => event.stopPropagation()}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          />
          {images.length > 1 && (
            <div className="absolute bottom-5 flex gap-2" onClick={(event) => event.stopPropagation()}>
              <button type="button" aria-label="Previous" onClick={() => setActive(index => (index - 1 + images.length) % images.length)} className="grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"><ChevronLeft size={18} /></button>
              <button type="button" aria-label="Next" onClick={() => setActive(index => (index + 1) % images.length)} className="grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"><ChevronRight size={18} /></button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
