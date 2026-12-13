/* ------------------------------------------------------------------
   Digital Forge — one consistent raw 3D bishop geometry.

   The mesh is built ONCE here, in 3D mesh-space coordinates
   (vx, vy, vz). The renderer (ForgeBishopAssembly) projects it with a
   dynamic camera yaw per frame, so the bishop can turntable-spin in
   real 3D and the front/back hemispheres can be styled separately.

     stage 1 — wide two-tier stepped circular plinth (bottom slab + bevel step)
     stage 2 — slender concave stem (smoothly curved neck column)
     stage 3 — wide horizontal collar disc (crisp-contour disc + pinch lip)
     stage 4 — bulbous rounded mitre head (bulge mid-dome) with a DEEP
              DIAGONAL slit carved through the upper-right quadrant
     stage 5 — distinct crown finial orb (neck pinch + spherical ball)

   Rings are stored with explicit arc-segment lists so the mitre's two
   lobes render as open arc segments each. Each ring/band also carries
   its arrival group so the renderer can fade slices in, bottom → top.
------------------------------------------------------------------ */

export interface MeshNode {
  id: number
  vx: number
  vy: number
  vz: number
  stage: number
  group: number
  start: number   // arrival window start (stage progress 0..1)
  end: number     // arrival window end
}

export interface MeshRing {
  ids: number[]                   // node ids, lobes concatenated (mitre: front+back)
  arcs: [number, number][]        // relative index pairs for horizontal ring segments
  stage: number
}

export interface MeshBand {
  bottomIds: number[]             // node ids on the lower ring
  topIds: number[]                // node ids on the upper ring (same length)
  stage: number
  subs: number[]                  // flat absolute node-id pairs (diagonal triangulation)
}

export interface MeshGroup {
  stage: number
  group: number
  start: number   // stage progress 0..1
  end: number
  nodeIds: number[]
}

export interface Mesh {
  nodes: MeshNode[]
  rings: MeshRing[]
  bands: MeshBand[]
  groups: MeshGroup[]
}

/* ---------- deterministic pseudo-random ---------- */
export const rand = (n: number, salt: number): number => {
  const x = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

/* ---------- geometry specs ---------- */

interface RingSpec { y: number; r: number; seg: number }

/* stage 1 — wide two-tier stepped circular plinth */
const STAGE1_RINGS: RingSpec[] = [
  { y: 540, r: 130, seg: 16 },   // slab bottom — wide two-tier base
  { y: 518, r: 130, seg: 16 },   // slab top — crisp horizontal contour
  { y: 492, r: 100, seg: 16 },   // bevel step — clean inset ledge
  { y: 462, r: 74,  seg: 16 },   // taper into the stem
]

/* stage 2 — slender concave stem */
const STAGE2_RINGS: RingSpec[] = [
  { y: 450, r: 44,  seg: 12 },
  { y: 418, r: 32,  seg: 12 },
  { y: 386, r: 30,  seg: 12 },
  { y: 350, r: 29,  seg: 12 },
  { y: 316, r: 27,  seg: 12 },   // waist
  { y: 288, r: 34,  seg: 12 },   // slight flare into the collar
]

/* stage 3 — wide horizontal collar disc */
const STAGE3_RINGS: RingSpec[] = [
  { y: 272, r: 56,  seg: 18 },   // disc bottom — wide collar
  { y: 258, r: 56,  seg: 18 },   // disc top — crisp contour
  { y: 248, r: 26,  seg: 18 },   // neck pinch
  { y: 240, r: 42,  seg: 18 },   // crisp lip
]

/* stage 4 — bulbous rounded mitre head (bulge mid-dome, smooth taper to the tip) */
const STAGE4_RINGS: RingSpec[] = [
  { y: 234, r: 38,  seg: 12 },   // neck
  { y: 204, r: 51,  seg: 12 },   // bulge — widest mitre point
  { y: 169, r: 47,  seg: 12 },
  { y: 138, r: 38,  seg: 12 },
  { y: 112, r: 29,  seg: 12 },
  { y:  90, r: 19,  seg: 12 },
  { y:  72, r: 10,  seg: 12 },   // smooth tip
]

/* stage 5 — clean crown finial: neck pinch + spherical orb */
const STAGE5_RINGS: RingSpec[] = [
  { y: 64, r:  9,   seg: 10 },   // neck pinch
  { y: 54, r: 17,   seg: 12 },   // orb bottom
  { y: 42, r: 24,   seg: 12 },   // orb lower
  { y: 32, r: 27,   seg: 12 },   // orb equator
  { y: 22, r: 23,   seg: 12 },   // orb upper
  { y: 13, r: 14,   seg: 10 },   // orb top
  { y:  6, r:  5,   seg:  8 },   // orb apex
]

/* group ring-index ranges per stage (splits the annulus into timed slices) */
const STAGE1_GROUPS = [[0, 1], [1, 3], [3, 4]]
const STAGE2_GROUPS = [[0, 2], [2, 4], [4, 6]]
const STAGE3_GROUPS = [[0, 2], [2, 3], [3, 4]]
const STAGE4_GROUPS = [[0, 3], [3, 5], [5, 7]]
const STAGE5_GROUPS = [[0, 7]]

/* arrival windows (start, end) per group per stage */
const ARRIVAL_WINDOW: Record<number, [number, number][]> = {
  1: [[0.02, 0.36], [0.24, 0.60], [0.50, 0.86]],
  2: [[0.02, 0.38], [0.26, 0.62], [0.54, 0.90]],
  3: [[0.02, 0.42], [0.34, 0.68], [0.62, 0.90]],
  4: [[0.02, 0.38], [0.30, 0.62], [0.54, 0.90]],
  5: [[0.02, 0.88]],
}

/* deep diagonal mitre slit — a notch carved into the upper-right quadrant of the
   mitre, opening wider from a slim cut at the neck into a deep slash at the crown
   (center sweeps diagonally across the head). Lobe-edge vertices are indented
   (deep crease) so the slit reads as carved, not just missing geometry. */

/* ---------- build context ---------- */

interface BuildCtx {
  nodes: MeshNode[]
  rings: MeshRing[]
  bands: MeshBand[]
  groups: { stage: number; group: number; start: number; end: number; nodeIds: number[] }[]
}

function pushNode(ctx: BuildCtx, vx: number, vy: number, vz: number, stage: number, group: number): number {
  const id = ctx.nodes.length
  ctx.nodes.push({ id, vx, vy, vz, stage, group, start: 0, end: 1 })
  return id
}

function groupOf(plan: number[][], ringIndex: number): number {
  const idx = plan.findIndex(([from, to]) => ringIndex >= from && ringIndex < to)
  return idx < 0 ? 0 : idx
}

function standardArcs(seg: number): [number, number][] {
  const arcs: [number, number][] = []
  for (let j = 0; j < seg; j++) arcs.push([j, (j + 1) % seg])
  return arcs
}

function lobeArcs(count: number, lobeOff: number): [number, number][] {
  const arcs: [number, number][] = []
  for (let j = 0; j < count - 1; j++) arcs.push([lobeOff + j, lobeOff + j + 1])
  return arcs
}

function buildStandardRings(ctx: BuildCtx, specs: RingSpec[], stage: number, groupPlan: number[][]): number[][] {
  const rings: number[][] = []
  specs.forEach((spec, ri) => {
    const group = groupOf(groupPlan, ri)
    const ids: number[] = []
    for (let j = 0; j < spec.seg; j++) {
      const a = (2 * Math.PI * j) / spec.seg
      ids.push(pushNode(ctx, Math.cos(a) * spec.r, spec.y, Math.sin(a) * spec.r, stage, group))
    }
    rings.push(ids)
    ctx.rings.push({ ids, arcs: standardArcs(spec.seg), stage })
  })
  return rings
}

/* gap geometry per ring: narrow at the neck, wide slash toward the crown */
function notchParams(y: number): { center: number; half: number } {
  const t = Math.min(1, Math.max(0, (234 - y) / (234 - 72)))
  return { center: 42 + 46 * t, half: 10 + 18 * t }
}

/* build one lobe of a mitre ring; edge vertices (nearest the gap) are
   indented inward so the notch reads as a deep carve */
function buildMitreRingSegments(ctx: BuildCtx, stage: number, group: number, y: number, r: number, seg: number, centerDeg: number, halfDeg: number, front: boolean): number[] {
  const ids: number[] = []
  const span = (360 - 2 * halfDeg) / 2
  for (let j = 0; j < seg; j++) {
    // 'front' lobe spans [center+half, center+half+span]; 'back' mirrors below center
    const a = front
      ? ((centerDeg + halfDeg + (span * j) / (seg - 1)) * Math.PI) / 180
      : ((centerDeg - halfDeg - (span * j) / (seg - 1)) * Math.PI) / 180
    // only verts nearest the gap are carved inward (a deep notch edge)
    const isEdge = front ? j === 0 : j === seg - 1
    const rr = isEdge ? r * 0.55 : r
    ids.push(pushNode(ctx, Math.cos(a) * rr, y, Math.sin(a) * rr, stage, group))
  }
  return ids
}

function buildMitreRings(ctx: BuildCtx, stage: number, groupPlan: number[][]): number[][] {
  const rings: number[][] = []
  STAGE4_RINGS.forEach(({ y, r, seg }, ri) => {
    const group = groupOf(groupPlan, ri)
    const { center, half } = notchParams(y)
    const backIds = buildMitreRingSegments(ctx, stage, group, y, r, seg, center, half, false)
    const frontIds = buildMitreRingSegments(ctx, stage, group, y, r, seg, center, half, true)
    const ids = [...frontIds, ...backIds]
    // arcs: front lobe then back lobe (each open — no closing arc across the slit)
    const arcs = [...lobeArcs(seg, 0), ...lobeArcs(seg, seg)]
    rings.push(ids)
    ctx.rings.push({ ids, arcs, stage })
  })
  return rings
}

function addBand(ctx: BuildCtx, bottomIds: number[], topIds: number[], stage: number, withSubs: boolean) {
  const n = Math.min(bottomIds.length, topIds.length)
  const subs: number[] = []
  const isMitre = bottomIds.length > 14
  for (let j = 0; j < n - 1; j++) {
    if (!withSubs) break
    if (j % 2 !== 0) continue
    const a = j
    const b = j + 1
    // diagonal may only span within the same lobe (e.g. mitre)
    if (isMitre && Math.floor(a / (bottomIds.length / 2)) !== Math.floor(b / (bottomIds.length / 2))) continue
    subs.push(bottomIds[a], topIds[b])
  }
  ctx.bands.push({ bottomIds: bottomIds.slice(0, n), topIds: topIds.slice(0, n), stage, subs })
}

function addConnectBands(ctx: BuildCtx) {
  const baseRings = ctx.rings.filter((r) => r.stage === 1)
  const stemRings = ctx.rings.filter((r) => r.stage === 2)
  const collarRings = ctx.rings.filter((r) => r.stage === 3)
  const headRings = ctx.rings.filter((r) => r.stage === 4)
  const finialRings = ctx.rings.filter((r) => r.stage === 5)

  addBand(ctx, baseRings[baseRings.length - 1].ids, stemRings[0].ids, 2, false)
  addBand(ctx, stemRings[stemRings.length - 1].ids, collarRings[0].ids, 3, true)
  addBand(ctx, collarRings[collarRings.length - 1].ids, headRings[0].ids, 4, true)
  addBand(ctx, headRings[headRings.length - 1].ids, finialRings[0].ids, 5, true)
}

/* ---------- main build ---------- */

let MESH: Mesh | null = null

export function getForgeMesh(): Mesh {
  if (MESH) return MESH

  const ctx: BuildCtx = { nodes: [], rings: [], bands: [], groups: [] }

  /* stage 1 — wide two-tier stepped plinth */
  buildStandardRings(ctx, STAGE1_RINGS, 1, STAGE1_GROUPS)
  /* stage 2 — concave stem */
  buildStandardRings(ctx, STAGE2_RINGS, 2, STAGE2_GROUPS)
  /* stage 3 — wide collar disc */
  buildStandardRings(ctx, STAGE3_RINGS, 3, STAGE3_GROUPS)
  /* stage 4 — bulbous mitre head (two lobes around the deep diagonal slit) */
  buildMitreRings(ctx, 4, STAGE4_GROUPS)
  /* stage 5 — crown finial orb */
  buildStandardRings(ctx, STAGE5_RINGS, 5, STAGE5_GROUPS)

  /* bands: ring-to-ring vertical struts + diagonal triangulation */
  for (let s = 1; s <= 5; s++) {
    const stageRings = ctx.rings.filter((r) => r.stage === s)
    for (let k = 0; k < stageRings.length - 1; k++) {
      addBand(
        ctx,
        stageRings[k].ids,
        stageRings[k + 1].ids,
        s,
        k % 2 === 0,
      )
    }
  }
  addConnectBands(ctx)

  /* assign arrival windows + centroids */
  for (let s = 1; s <= 5; s++) {
    const stageNodes = ctx.nodes.filter((n) => n.stage === s)
    const win = ARRIVAL_WINDOW[s]
    const groupIds = Array.from(new Set(stageNodes.map((n) => n.group))).sort((a, b) => a - b)
    for (const g of groupIds) {
      const members = stageNodes.filter((n) => n.group === g)
      const w = win[g]
      const count = members.length
      members.forEach((n, i) => {
        const spread = Math.max(0, (w[1] - w[0]) - 0.16)
        const jitter = rand(n.id, 3) * 0.06
        n.start = w[0] + (count <= 1 ? spread * 0.5 : (i / (count - 1)) * spread) + jitter
        n.end = w[0] + 0.16 + (count <= 1 ? spread * 0.5 : (i / (count - 1)) * spread) + jitter
      })
      ctx.groups.push({ stage: s, group: g, start: w[0], end: w[1], nodeIds: members.map((m) => m.id) })
    }
  }

  MESH = { nodes: ctx.nodes, rings: ctx.rings, bands: ctx.bands, groups: ctx.groups }
  return MESH
}
