/**
 * ForgeHeroParticles — the hero's floating particle cluster.
 *
 * On first load this renders a small cluster of gently floating particles
 * beneath the hero copy. As the visitor scrolls into the first service,
 * the same particles travel toward the right-hand artwork area (the base
 * vertices of the bishop). As they settle, the crisp base mesh draws in
 * on the canvas and the hero particles fade out. Scrolling up reverses
 * the travel and returns the particles beneath the hero copy.
 *
 * Implementation: one <svg> layer absolutely positioned over the whole
 * .forge-sequence container (pointer-events: none). Each particle is a
 * <circle> whose position is written once per frame from the shared
 * mesh/prepared state — zero React re-renders, no per-frame allocation.
 */
import { useEffect } from 'react'
import type { MotionValue } from 'framer-motion'
import { getForgePrepared, DEFAULT_VIEWPORT, type Prepared, type ForgeViewport } from './ForgeBishopAssembly'
import { rand } from './forge-mesh'

const TWO_PI = Math.PI * 2
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t)
const smoothstep = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}

/* opening phase — base (stage 1) travel range inside the master progress */
const OPENING_START = 0.02
const OPENING_END = 0.165

const EMERALD = '#059669'

interface Particle {
  idx: number          // index into prepared.nodes (stage 1 only)
  phase: number
  phase2: number
  r0: number          // base radius during idle
  startX: number
  startY: number
}

interface Props {
  containerRef: React.RefObject<HTMLElement | null>
  bandRef: React.RefObject<HTMLElement | null>
  canvasRef: React.RefObject<HTMLCanvasElement | null>
  layerRef: React.RefObject<SVGSVGElement | null>
  groupRef: React.RefObject<SVGGElement | null>
  progress: MotionValue<number>
  reduced: boolean
  viewport?: ForgeViewport
}

export default function ForgeHeroParticles({
  containerRef,
  bandRef,
  canvasRef,
  layerRef,
  groupRef,
  progress,
  reduced,
  viewport = DEFAULT_VIEWPORT,
}: Props) {
  useEffect(() => {
    if (reduced) return
    const group = groupRef.current
    if (!group) return
    const prepared: Prepared = getForgePrepared()

    /* stage-1 (base) particles — one per base vertex */
    const baseNodes = prepared.nodes.filter((n) => n.stage === 1)
    const particles: Particle[] = baseNodes.map((nd) => ({
      idx: nd.id,
      phase: rand(nd.id, 17) * TWO_PI,
      phase2: rand(nd.id, 19) * TWO_PI,
      r0: 2.0 + rand(nd.id, 9) * 1.5,
      startX: 0,
      startY: 0,
    }))
    const n = particles.length

    /* create circles once */
    const circles: SVGCircleElement[] = new Array(n)
    for (let i = 0; i < n; i++) {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      c.setAttribute('fill', EMERALD)
      c.setAttribute('opacity', '0')
      group.appendChild(c)
      circles[i] = c
    }

    const measure = () => {
      const container = containerRef.current
      const band = bandRef.current
      if (!container || !band) return
      const containerRect = container.getBoundingClientRect()
      const bandRect = band.getBoundingClientRect()
      const bandLeft = bandRect.left - containerRect.left
      const bandTop = bandRect.top - containerRect.top
      const bandW = bandRect.width
      const bandH = bandRect.height
      for (let i = 0; i < n; i++) {
        const p = particles[i]
        const nx = rand(p.idx, 31)
        const ny = rand(p.idx, 37)
        // a compact ellipse cluster beneath the centered hero copy
        const theta = (i / n) * Math.PI * 2
        p.startX =
          bandLeft + bandW * 0.5 + Math.cos(theta) * bandW * 0.155 * (0.55 + rand(p.idx, 45) * 0.5) + (nx - 0.5) * 16
        p.startY =
          bandTop + bandH * 0.5 + Math.sin(theta) * bandH * 0.3 * (0.55 + rand(p.idx, 47) * 0.5) + (ny - 0.5) * 14
      }
    }

    measure()
    window.addEventListener('resize', measure)
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined' && containerRef.current && bandRef.current) {
      ro = new ResizeObserver(measure)
      ro.observe(containerRef.current)
      ro.observe(bandRef.current)
    }

    let isVisible = true
    const iv = new IntersectionObserver(
      ([entry]) => { isVisible = entry.isIntersecting },
      { rootMargin: '-40% 0px -40% 0px' },
    )
    if (containerRef.current) iv.observe(containerRef.current)

    let raf = 0
    let stopped = false
    const tick = (now: number) => {
      raf = 0
      if (stopped) return
      if (isVisible) {
        const master = progress.get()
        const wob = now / 1000
        const openT = clamp01((master - OPENING_START) / (OPENING_END - OPENING_START))
        const eased = easeInOut(openT)

        const canvas = canvasRef.current
        const container = containerRef.current
        if (canvas && container) {
          const cRect = canvas.getBoundingClientRect()
          const ctRect = container.getBoundingClientRect()
          const cssScale = Math.min(cRect.width / viewport.w, cRect.height / viewport.h)
          if (cssScale > 0.001) {
            const offX = (cRect.width - viewport.w * cssScale) / 2 - viewport.x0 * cssScale
            const offY = (cRect.height - viewport.h * cssScale) / 2 - viewport.y0 * cssScale
            const baseCX = cRect.left - ctRect.left
            const baseCY = cRect.top - ctRect.top
            for (let i = 0; i < n; i++) {
              const p = particles[i]
              const idx = p.idx
              const c = circles[i]
              const ts = prepared.ts[idx]
              const vis = 1 - smoothstep(0.74, 0.86, ts)
              if (vis <= 0.001) {
                if (c.getAttribute('opacity') !== '0') c.setAttribute('opacity', '0')
                continue
              }
              const targetX = baseCX + offX + prepared.sx[idx] * cssScale
              const targetY = baseCY + offY + prepared.sy[idx] * cssScale
              const driftX = Math.sin(wob * 0.62 + p.phase) * 2.4 * (1 - eased)
              const driftY = Math.cos(wob * 0.47 + p.phase2) * 2.1 * (1 - eased)
              const bulge = Math.sin(eased * Math.PI) * -30
              const x = p.startX + (targetX - p.startX) * eased + driftX
              const y = p.startY + (targetY - p.startY) * eased + driftY + bulge
              const pulse = 0.9 + 0.1 * Math.sin(wob * 1.4 + p.phase2)
              const opacity = vis * (0.82 + 0.18 * Math.sin(wob * 0.8 + p.phase)) * pulse
              const r = p.r0 * (1 - ts * 0.28) * (0.92 + 0.08 * Math.sin(wob * 1.1 + p.phase2))
              c.setAttribute('cx', x.toFixed(1))
              c.setAttribute('cy', y.toFixed(1))
              c.setAttribute('r', Math.max(0.6, r).toFixed(2))
              c.setAttribute('opacity', clamp01(opacity).toFixed(3))
            }
          }
        }
      }
      if (!stopped) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      stopped = true
      if (raf) cancelAnimationFrame(raf)
      ro?.disconnect()
      window.removeEventListener('resize', measure)
      iv.disconnect()
      for (const c of circles) c.remove()
    }
  }, [reduced, progress, containerRef, bandRef, canvasRef, layerRef, groupRef, viewport])

  /* render nothing — the svg itself is rendered by the parent; circles
     are appended here */
  return null
}
