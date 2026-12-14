import { useEffect, useRef, useState, type ComponentType } from 'react'
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  useMotionValue,
  type MotionValue,
} from 'framer-motion'
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronDown,
  Globe2,
  Layers,
  ShieldCheck,
  Smartphone,
  Store,
} from 'lucide-react'
import { useApp, useLocalised } from '../lib/store'
import type { DictKey } from '../lib/i18n'
import { WhatsAppIcon, waLink } from '../components/brand'
import { site } from '../lib/i18n'
import { Reveal, SectionHead } from '../components/layout'
import { WhatsAppBand } from './home'
import { BishopAssembly } from '../components/ForgeBishopAssembly'
import ForgeHeroParticles from '../components/ForgeHeroParticles'

/* ------------------------------------------------------------------
   The Digital Forge — transparent floating plexus bishop.
   One continuous sequence: hero copy on the left, the single bishop
   in the right rail (same instance throughout), five scrolling service
   cards + final contact CTA. 768px+ = two columns; phones stack with a
   compact sticky artwork above the scrolling content. One 0%→100%
   scroll-driven assembly, reverse-on-scroll-up, reduced motion =
   completed state.
------------------------------------------------------------------ */

interface StageDef {
  n: number
  icon: ComponentType<{ size?: number | string; strokeWidth?: number | string }>
  primary: DictKey
  phase: DictKey
  body: DictKey
  points: DictKey[]
}

/* Per-stage reveal window (master progress) — each later card fades in
   in sync with its bishop stage */
const REVEAL_WINDOWS: [number, number][] = [
  [0, 0.16],       // POS — intro beat
  [0.22, 0.36],    // Websites — stem
  [0.42, 0.56],    // Mobile Apps — collar
  [0.62, 0.76],    // Maintenance & Support — head
  [0.82, 0.96],    // Warranty — finial
]

const STAGE_PRIMARY_KEYS: DictKey[] = [
  'software.svc1Primary',
  'software.svc2Primary',
  'software.svc3Primary',
  'software.svc4Primary',
  'software.svc5Primary',
]

const STAGES: StageDef[] = [
  {
    n: 1,
    icon: Store,
    primary: 'software.svc1Primary',
    phase: 'software.stage1Phase',
    body: 'software.stage1Body',
    points: ['software.stage1Point1', 'software.stage1Point2', 'software.stage1Point3'],
  },
  {
    n: 2,
    icon: Globe2,
    primary: 'software.svc2Primary',
    phase: 'software.stage2Phase',
    body: 'software.stage2Body',
    points: ['software.stage2Point1', 'software.stage2Point2', 'software.stage2Point3'],
  },
  {
    n: 3,
    icon: Smartphone,
    primary: 'software.svc3Primary',
    phase: 'software.stage3Phase',
    body: 'software.stage3Body',
    points: ['software.stage3Point1', 'software.stage3Point2', 'software.stage3Point3'],
  },
  {
    n: 4,
    icon: ShieldCheck,
    primary: 'software.svc4Primary',
    phase: 'software.stage4Phase',
    body: 'software.stage4Body',
    points: ['software.stage4Point1', 'software.stage4Point2', 'software.stage4Point3'],
  },
  {
    n: 5,
    icon: BadgeCheck,
    primary: 'software.svc5Primary',
    phase: 'software.stage5Phase',
    body: 'software.stage5Body',
    points: ['software.stage5Point1', 'software.stage5Point2', 'software.stage5Point3'],
  },
]

/* ==================================================================
   One service card (left column)
   ================================================================== */

function StageCard({
  stage,
  progress,
  animated,
  reveal,
}: {
  stage: (typeof STAGES)[number]
  progress: MotionValue<number>
  animated: boolean
  reveal: [number, number]
}) {
  const { t } = useApp()
  const Icon = stage.icon
  const cardRef = useRef<HTMLElement | null>(null)
  const [active, setActive] = useState(false)
  const [ra, rb] = reveal
  const cardOpacity = useTransform(progress, [ra, rb], [0, 1])
  const cardY = useTransform(progress, [ra, rb], [28, 0])

  useEffect(() => {
    const el = cardRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => setActive(e.isIntersecting)),
      { rootMargin: '-38% 0px -38% 0px', threshold: 0.01 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <motion.article
      ref={cardRef as never}
      id={`forge-stage-${stage.n}`}
      aria-label={t(stage.primary)}
      aria-current={active ? 'step' : undefined}
      style={animated ? { opacity: cardOpacity, y: cardY } : undefined}
      className={`forge-card${active ? ' is-active' : ''}`}
    >
      <span className="forge-card-badge" aria-hidden="true">
        <span className="forge-card-badge-dot" />
        {t('software.cardActive')}
      </span>

      <span className="forge-card-eyebrow">
        {`${String(stage.n).padStart(2, '0')} • ${t(stage.phase)}`}
      </span>

      <div className="flex items-center gap-3">
        <span className="forge-icon" aria-hidden="true">
          <Icon size={20} strokeWidth={1.9} />
        </span>
        <h2 className="forge-card-title">{t(stage.primary)}</h2>
      </div>

      <p className="forge-card-body">{t(stage.body)}</p>

      <ul className="forge-points">
        {stage.points.map((key) => (
          <li key={key}>
            <span className="forge-point-mark" aria-hidden="true">
              <Check size={10} strokeWidth={3.4} />
            </span>
            {t(key)}
          </li>
        ))}
      </ul>

      {stage.n === 5 && (
        <p className="forge-warranty">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-deep" aria-hidden="true" />
          <span>{t('software.warrantyNote')}</span>
        </p>
      )}
    </motion.article>
  )
}

/* ==================================================================
   Contact CTA — the final section of the left column
   ================================================================== */

function ContactCtaSection() {
  const { t } = useApp()
  return (
    <section id="forge-cta" aria-labelledby="forge-cta-title" className="forge-cta-section">
      <div className="forge-complete">
        <Check size={13} strokeWidth={3.4} aria-hidden="true" />
        {t('software.completionTitle')}
      </div>
      <h3 id="forge-cta-title" className="forge-cta-title">
        {t('software.ctaTitle')}
      </h3>
      <p className="forge-cta-body">{t('software.ctaBody')}</p>
      <div className="forge-cta">
        <a href={waLink(t('software.ctaWhatsapp'))} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-lg">
          <WhatsAppIcon size={18} />
          {t('software.ctaButton')}
        </a>
        <a href="/contact" className="btn btn-primary btn-lg">
          {t('software.ctaQuote')}
          <ArrowUpRight size={17} aria-hidden="true" />
        </a>
      </div>
    </section>
  )
}

/* ==================================================================
   Hero — copy only; the bishop lives in the right rail for the whole
   sequence. The scroll link jumps to the POS Systems card.
   ================================================================== */

function Hero({ bandRef }: { bandRef: React.RefObject<HTMLDivElement | null> }) {
  const { t } = useApp()
  return (
    <header className="forge-hero" aria-labelledby="forge-hero-title">
      <div className="forge-hero-copy">
        <h1 id="forge-hero-title" className="forge-hero-title">
          {t('software.heroHeading')}
        </h1>
        <p className="forge-hero-description">{t('software.heroDescription')}</p>
      </div>

      {/* particle band — the floating hero particles start here */}
      <div className="forge-particle-band" ref={bandRef} aria-hidden="true" />
    </header>
  )
}

/* ==================================================================
   Floating pill — live assembly % under the bishop
   ================================================================== */

function AssemblyPill({ progress, reduced }: { progress: MotionValue<number>; reduced: boolean }) {
  const { t } = useApp()
  const pctText = useTransform(progress, (v) =>
    reduced ? '100%' : `${Math.round(v * 100)}%`,
  )
  const barWidth = useTransform(progress, (v) => `${Math.round(v * 100)}%`)
  const stageKey = useTransform(progress, (v) =>
    reduced
      ? STAGE_PRIMARY_KEYS[4]
      : STAGE_PRIMARY_KEYS[Math.min(4, Math.max(0, Math.floor(v * 5)))],
  )
  const stageLabel = useTransform(stageKey, (key) => t(key as DictKey))
  return (
    <div className="forge-pill" aria-live="polite">
      <span className="forge-pill-dot" aria-hidden="true" />
      <motion.span className="forge-pill-stage">{stageLabel}</motion.span>
      <span className="forge-pill-sep" aria-hidden="true">•</span>
      <motion.span className="forge-pill-pct">{pctText}</motion.span>
      <span className="forge-pill-bar" aria-hidden="true">
        <motion.span className="forge-pill-bar-fill" style={{ width: barWidth }} />
      </span>
    </div>
  )
}

/* ------------------------------------------------------------------
   Phones — normal-flow centered bishop above an expandable service list
   ------------------------------------------------------------------ */

/** Tracks the <768px breakpoint. SSR renders desktop (mobile layout swaps in on hydration). */
function useMobile(): boolean {
  const [matches, setMatches] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches,
  )
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)')
    const handler = () => setMatches(media.matches)
    handler()
    media.addEventListener('change', handler)
    return () => media.removeEventListener('change', handler)
  }, [])
  return matches
}

function MobileServiceRow({
  stage,
  open,
  onToggle,
  t,
}: {
  stage: (typeof STAGES)[number]
  open: boolean
  onToggle: () => void
  t: (key: DictKey) => string
}) {
  const Icon = stage.icon
  return (
    <div className="forge-row" data-open={open ? 'true' : 'false'}>
      <button
        type="button"
        className="forge-row-trigger"
        id={`forge-row-${stage.n}`}
        aria-expanded={open}
        aria-controls={`forge-row-panel-${stage.n}`}
        onClick={onToggle}
      >
        <span className="forge-row-icon" aria-hidden="true">
          <Icon size={17} strokeWidth={1.9} />
        </span>
        <span className="forge-row-title">{t(stage.primary)}</span>
        <span className="forge-row-chevron" aria-hidden="true">
          <ChevronDown size={18} strokeWidth={2.2} />
        </span>
      </button>
      <div
        id={`forge-row-panel-${stage.n}`}
        role="region"
        aria-labelledby={`forge-row-${stage.n}`}
        className="forge-row-panel"
        data-open={open ? 'true' : 'false'}
      >
        <div className="forge-row-panel-inner">
          <div className="forge-row-content">
            <p className="forge-row-body">{t(stage.body)}</p>
            <ul className="forge-row-points">
              {stage.points.map((key) => (
                <li key={key}>
                  <Check size={12} strokeWidth={3.4} aria-hidden="true" />
                  <span>{t(key)}</span>
                </li>
              ))}
            </ul>
            {stage.n === 5 && (
              <p className="forge-warranty">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-deep" aria-hidden="true" />
                <span>{t('software.warrantyNote')}</span>
              </p>
            )}
            <a
              href={waLink(t('software.ctaWhatsapp'))}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp btn-sm forge-row-cta"
            >
              <WhatsAppIcon size={16} />
              <span>{t('software.ctaButton')}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ==================================================================
   Forge grid — left cards, right sticky floating bishop
   ================================================================== */

function readSafeAreaTop(): number {
  if (typeof document === 'undefined') return 0
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:absolute;left:-9999px;top:0;height:0;padding-top:env(safe-area-inset-top);visibility:hidden;'
  document.body.appendChild(probe)
  const h = probe.offsetHeight
  probe.remove()
  return h
}

function ForgeSequence({ reduced }: { reduced: boolean }) {
  const { t } = useApp()
  const isMobile = useMobile()
  const [openIndex, setOpenIndex] = useState(0)
  const openIndexRef = useRef(0)
  openIndexRef.current = openIndex
  const sequenceRef = useRef<HTMLDivElement | null>(null)
  const cardsRef = useRef<HTMLDivElement | null>(null)
  const bandRef = useRef<HTMLDivElement | null>(null)
  const particleLayerRef = useRef<SVGSVGElement | null>(null)
  const particleGroupRef = useRef<SVGGElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const railRef = useRef<HTMLDivElement | null>(null)
  const clipBandRef = useRef<HTMLDivElement | null>(null)
  const headerRef = useRef<HTMLElement | null>(null)
  const safeAreaRef = useRef(0)
  const headerHRef = useRef(66)
  const railHRef = useRef(118)
  const clipStuckRef = useRef(false)

  const { scrollYProgress } = useScroll({
    target: sequenceRef,
    offset: ['start start', 'end 85%'],
  })
  const master = useMotionValue(0)

  // One continuous timeline. On first load at the top, the intro plays
  // automatically (dots travel right, the base assembles, the first card
  // fades in). As soon as the visitor scrolls, the same value is driven by
  // scrolling — the bishop continues from wherever the intro left off.
  useEffect(() => {
    if (reduced) {
      master.set(1)
      return
    }
    const INTRO_END = 0.168
    const DURATION = 2600
    let cancelled = false
    let introActive = true
    let stuck = INTRO_END
    const startTime = performance.now()

    if (Math.abs(window.scrollY) > 4) {
      // Loaded mid-page: no intro — snap straight to scroll state.
      introActive = false
      stuck = INTRO_END
      master.set(stuck + (1 - stuck) * scrollYProgress.get())
    }

    const onScroll = () => {
      if (introActive) {
        introActive = false
        stuck = master.get()
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    let raf = 0
    let lastTime: number | null = null
    const frame = (now: number) => {
      if (cancelled) return
      if (introActive) {
        const t = Math.min(1, (now - startTime) / DURATION)
        const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t
        master.set(INTRO_END * eased)
        if (t >= 1) {
          introActive = false
          stuck = INTRO_END
        }
      } else {
        const dt = lastTime === null ? 16 : Math.min(64, now - lastTime)
        const isMobileView = window.matchMedia('(max-width: 767px)').matches
        let target: number
        if (isMobileView) {
          // Phones — the bishop advances/rewinds to the open service's stage
          const open = openIndexRef.current
          target = open < 0 ? 0 : (open + 1) * 0.2
        } else {
          const sp = scrollYProgress.get()
          const base = stuck
          target = base + (1 - base) * sp
        }
        const cur = master.get()
        const ratio = Math.min(1, Math.max(0, dt / 16.7))
        const factor = 1 - Math.pow(1 - 0.16, ratio)
        master.set(Math.abs(target - cur) < 0.0005 ? target : cur + (target - cur) * factor)
      }
      lastTime = now
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
    }
  }, [reduced, master, scrollYProgress])

  /* Measure the real header + rail heights (never fixed rem values) and keep
     the mobile clip band glued to the lower edge of the bishop area. */
  useEffect(() => {
    const rail = railRef.current
    const sequence = sequenceRef.current
    const clipBand = clipBandRef.current
    if (!rail || !sequence || !clipBand) return
    headerRef.current = document.querySelector('[data-site-header]')
    safeAreaRef.current = readSafeAreaTop()

    let lastHeaderH = -1
    let lastRailH = -1

    const syncVars = () => {
      const headerH = headerRef.current?.offsetHeight ?? 0
      if (headerH !== lastHeaderH) {
        lastHeaderH = headerH
        headerHRef.current = headerH
        sequence.style.setProperty('--header-h', `${headerH}px`)
      }
      const railH = rail.offsetHeight
      if (railH !== lastRailH) {
        lastRailH = railH
        railHRef.current = railH
        sequence.style.setProperty('--rail-h', `${railH}px`)
      }
    }
    syncVars()

    const sync = () => {
      safeAreaRef.current = readSafeAreaTop()
      syncVars()
    }
    window.addEventListener('resize', sync)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncVars) : null
    if (ro) {
      ro.observe(rail)
      if (headerRef.current) ro.observe(headerRef.current)
    }

    let stopped = false
    let raf = 0
    let lastPad = -1
    let lastBandH = -1
    const tick = () => {
      raf = 0
      if (stopped) return
      if (window.matchMedia('(max-width: 767px)').matches) {
        const r = rail.getBoundingClientRect()
        const hidden = document.body.classList.contains('site-header-hidden')
        const stuckTop = hidden ? Math.max(safeAreaRef.current, 8) : headerHRef.current + 8
        if (!clipStuckRef.current && r.top <= stuckTop + 3) clipStuckRef.current = true
        if (clipStuckRef.current && r.top > stuckTop + 240) clipStuckRef.current = false
        const stuck = clipStuckRef.current
        const pad = stuck ? Math.max(0, r.top) : 0
        const h = Math.max(0, pad + r.height)
        if (pad !== lastPad) {
          lastPad = pad
          clipBand.style.top = pad > 0 ? `${-pad}px` : '0px'
        }
        if (h !== lastBandH) {
          lastBandH = h
          clipBand.style.height = h > 0 ? `${h}px` : '0px'
        }
      }
      if (!stopped) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      stopped = true
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('resize', sync)
      ro?.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleMobileToggle = (i: number) => {
    setOpenIndex((prev) => (prev === i ? -1 : i))
  }

  if (isMobile) {
    /* ------- phones — normal-flow Bishop above an expandable service list ------- */
    return (
      <div ref={sequenceRef} className="forge-sequence forge-sequence-mobile" aria-label={t('software.heroServices')}>
        <Hero bandRef={bandRef} />
        <div className="forge-mobile-figure" aria-hidden="false">
          <div className="forge-mobile-figure-inner">
            <BishopAssembly progress={master} ariaLabel={t('software.figureLabel')} canvasRef={canvasRef} />
          </div>
        </div>
        <div className="forge-mobile-services">
          <h2 className="forge-mobile-services-title">{t('software.heroServices')}</h2>
          <div className="forge-rows">
            {STAGES.map((stage, i) => (
              <MobileServiceRow
                key={stage.n}
                stage={stage}
                open={openIndex === i}
                onToggle={() => handleMobileToggle(i)}
                t={t}
              />
            ))}
          </div>
        </div>
        <ContactCtaSection />
      </div>
    )
  }

  return (
    <div ref={sequenceRef} className="forge-sequence" aria-label={t('software.heroServices')}>
      <Hero bandRef={bandRef} />

      {/* particle layer — hero particles ride this layer into the rail */}
      <svg ref={particleLayerRef} className="forge-particle-layer" aria-hidden="true">
        <g ref={particleGroupRef} />
      </svg>
      <ForgeHeroParticles
        containerRef={sequenceRef}
        bandRef={bandRef}
        canvasRef={canvasRef}
        layerRef={particleLayerRef}
        groupRef={particleGroupRef}
        progress={master}
        reduced={reduced}
      />

      <div className="forge-body">
        {/* left column — 5 scrolling service cards + final contact CTA */}
        <div ref={cardsRef} className="forge-cards">
          {STAGES.map((stage, i) => (
            <StageCard
              key={stage.n}
              stage={stage}
              progress={master}
              animated={!reduced}
              reveal={REVEAL_WINDOWS[i] ?? [0, 0.16]}
            />
          ))}
          <ContactCtaSection />
        </div>

        {/* right rail — background-free floating bishop + live pill */}
        <div className="forge-rail" ref={railRef}>
          {/* mobile clip band — opaque paper strip masking card content at the
              lower edge of the bishop area; hidden on desktop (display:none) */}
          <div ref={clipBandRef} className="forge-clip-band" aria-hidden="true" />
          <div className="forge-rail-inner">
            <div className="forge-artwork">
              <div className="forge-ambient" aria-hidden="true" />
              <span className="forge-tick forge-tick-tl" aria-hidden="true">+</span>
              <span className="forge-tick forge-tick-tr" aria-hidden="true">+</span>
              <span className="forge-tick forge-tick-bl" aria-hidden="true">+</span>
              <span className="forge-tick forge-tick-br" aria-hidden="true">+</span>
              <BishopAssembly progress={master} ariaLabel={t('software.figureLabel')} canvasRef={canvasRef} />
            </div>
            <AssemblyPill progress={master} reduced={reduced} />
          </div>
        </div>
      </div>
    </div>
  )
}

/* ==================================================================
   Page
   ================================================================== */

export default function SoftwarePage() {
  const reduced = useReducedMotion()

  return (
    <div className="page-enter">
      <ForgeSequence reduced={!!reduced} />

      <TrackAndPortfolio />
    </div>
  )
}

/* ==================================================================
   Track + portfolio + CTA band (unchanged content)
   ================================================================== */

function TrackAndPortfolio() {
  const { t, projects, navigate } = useApp()
  const pick = useLocalised()
  return (
    <>
      <div className="wrap relative">
        <div className="track-banner">
          <span className="track-banner-icon" aria-hidden="true">
            <Layers size={19} strokeWidth={1.9} />
          </span>
          <div className="track-banner-copy">
            <h3>{t('software.trackBannerTitle')}</h3>
            <p>{t('software.trackBannerBody')}</p>
          </div>
          <button type="button" onClick={() => navigate('/track')} className="btn btn-ghost btn-sm">
            {t('software.trackCta')}
            <ArrowUpRight size={15} />
          </button>
        </div>
      </div>

      {/* ---------------- portfolio (kept for #work deep-link) ---------------- */}
      <section id="work" className="relative scroll-mt-20 overflow-hidden bg-mist py-14 sm:py-20">
        <div className="pointer-events-none absolute inset-0 circuit opacity-50" aria-hidden="true" />
        <div className="wrap relative">
          <SectionHead
            eyebrow={t('work.view')}
            title={t('software.portfolioTitle')}
            lead={t('software.portfolioLead')}
          />
          <div className="grid gap-3.5 sm:grid-cols-2">
            {projects.map((project, i) => (
              <Reveal key={project.id} delay={i * 80}>
                <article className="group flex h-full flex-col overflow-hidden rounded-[22px] border border-line bg-white transition-all duration-[420ms] hover:-translate-y-1 hover:shadow-[0_28px_56px_-38px_rgba(19,34,31,.7)]">
                  <div className={`relative h-[130px] w-full bg-gradient-to-br ${project.gradient}`}>
                    <div className="pointer-events-none absolute inset-0 circuit-light opacity-30" aria-hidden="true" />
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_22%_18%,rgba(255,255,255,.16),transparent_58%)]" />
                    <span className="absolute left-4 top-4 rounded-full bg-white/15 px-2 py-0.5 text-[9.5px] uppercase tracking-[0.14em] text-white/80 backdrop-blur-sm" style={{ fontWeight: 650 }}>
                      {project.year}
                    </span>
                    <span className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full bg-white/15 text-white/85 backdrop-blur-sm transition-transform duration-500 group-hover:rotate-45">
                      <ArrowUpRight size={14} />
                    </span>
                    <span className="absolute bottom-3.5 left-4 text-[15px] text-white/90" style={{ fontWeight: 650 }}>
                      {pick(project.title, project.title_si)}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <p className="text-[10.5px] uppercase tracking-[0.12em] text-muted" style={{ fontWeight: 650 }}>
                      {project.client}
                    </p>
                    <p className="mt-2 flex-1 text-[14px] leading-relaxed text-slate-body sm:text-[13px]">
                      {pick(project.summary, project.summary_si)}
                    </p>
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {project.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-mist px-2 py-0.5 text-[9.5px] text-slate-body"
                            style={{ fontWeight: 600 }}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <span className="pill pill-mint">
                        <Check size={10} strokeWidth={3} />
                        {t('software.delivered')}
                      </span>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>

          <Reveal>
            <div className="stack-band">
              <div>
                <p className="stack-title">{t('software.stackTitle')}</p>
                <p className="stack-body">{t('software.stackBody')}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['React', 'TypeScript', 'Supabase', 'Cloudflare', 'Node'].map((tech) => (
                  <span
                    key={tech}
                    className="rounded-full border border-line bg-white px-2.5 py-1 text-[10.5px] text-slate-body"
                    style={{ fontWeight: 600 }}
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <WhatsAppBand />
      <div className="border-t border-line bg-mist/60">
        <div className="wrap py-4 text-center text-[11.5px] text-slate-body">
          <a href={`tel:${site.hotline.number}`} className="hover:text-ink hover:underline">
            {site.hotline.display}
          </a>
          {' · '}
          {site.email}
        </div>
      </div>
    </>
  )
}
