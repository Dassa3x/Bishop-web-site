/**
 * Frontend-only data layer.
 *
 * There is no database and no backend connection here. Every read and write
 * resolves against seeded content held in this browser's localStorage, so the
 * whole site — the shop, the tracker and the partner panel — is fully
 * explorable offline. Nothing leaves the device.
 *
 * Swapping in a real backend later means reimplementing these ~10 exported
 * functions; no page or component needs to change.
 */
import { demoJobs, demoProducts, demoProjects } from './demo-data'
import { normaliseRef } from './format'
import type { Job, Product, Project, Pulse } from './types'

const LS_JOBS = 'bishop-web-jobs-v1'
const LS_PRODUCTS = 'bishop-web-products-v1'
const LS_PROJECTS = 'bishop-web-projects-v1'
const LS_AUTH = 'bishop-web-demo-auth'

const read = <T,>(keyName: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(keyName)
    if (!raw) return structuredClone(fallback)
    return JSON.parse(raw) as T
  } catch {
    return structuredClone(fallback)
  }
}

const write = (keyName: string, value: unknown) => {
  try {
    localStorage.setItem(keyName, JSON.stringify(value))
  } catch {
    /* storage quota or private mode — keep the session usable in memory */
  }
}

let sessionUser: { email: string } | null = null

const readSession = () => {
  try {
    const raw = localStorage.getItem(LS_AUTH)
    sessionUser = raw ? (JSON.parse(raw) as { email: string }) : null
  } catch {
    sessionUser = null
  }
  return sessionUser
}
readSession()

/** Kept for the UI: this build has no live backend, so it always reports true. */
export const isDemo = true

/* --------------------------- public identity ------------------------ */

const maskName = (name: string) => {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0) return 'Customer'
  const first = parts[0]
  const lastInitial = parts.length > 1 ? `${parts[parts.length - 1][0]}.` : ''
  return `${first} ${lastInitial}`.trim()
}

/**
 * The public queue never shows a full customer name — only the first name and
 * a surname initial — so the receipt lookup can stay account-free.
 */
export const maskJob = (job: Job): Job => ({
  ...job,
  customer_name: maskName(job.customer_name),
})

/* ---------------------------- public reads -------------------------- */

export async function fetchJobs(): Promise<Job[]> {
  return read<Job[]>(LS_JOBS, demoJobs).filter((j) => !j.hidden)
}

export async function fetchProducts(): Promise<Product[]> {
  return read<Product[]>(LS_PRODUCTS, demoProducts).filter((p) => p.published)
}

export async function fetchProjects(): Promise<Project[]> {
  return read<Project[]>(LS_PROJECTS, demoProjects)
    .filter((p) => p.published)
    .sort((a, b) => a.sort - b.sort)
}

export function pulseFromJobs(jobs: Job[]): Pulse {
  const weekAgo = Date.now() - 7 * 86_400_000
  return {
    repairsOpen: jobs.filter((j) => j.kind === 'repair' && j.status !== 'done').length,
    buildsOpen: jobs.filter((j) => j.kind === 'project' && j.status !== 'done').length,
    doneThisWeek: jobs.filter(
      (j) => j.status === 'done' && new Date(j.completed_at || j.updated_at).getTime() >= weekAgo,
    ).length,
    updatedAt: jobs.reduce((latest, j) => (j.updated_at > latest ? j.updated_at : latest), ''),
  }
}

/**
 * Public receipt lookup. Accepts `BT-1042` / `SW-205` style references and
 * returns a name-masked job, or null when nothing matches.
 */
export async function lookupJob(rawRef: string): Promise<Job | null> {
  const ref = normaliseRef(rawRef)
  if (!ref) return null
  const hit = read<Job[]>(LS_JOBS, demoJobs).find(
    (j) => normaliseRef(j.ref) === ref && !j.hidden,
  )
  return hit ? maskJob(hit) : null
}

/* ------------------------------- partner ---------------------------- */

export const demoCredentials = { email: 'partner@bishoptechnologies.lk', password: 'bishop2026' }

export async function getSessionEmail(): Promise<string | null> {
  return readSession()?.email ?? null
}

export async function signIn(email: string, password: string) {
  if (
    email.trim().toLowerCase() === demoCredentials.email &&
    password === demoCredentials.password
  ) {
    sessionUser = { email: demoCredentials.email }
    write(LS_AUTH, sessionUser)
    return { email: demoCredentials.email }
  }
  throw new Error('invalid')
}

export async function signOut() {
  sessionUser = null
  try {
    localStorage.removeItem(LS_AUTH)
  } catch {
    /* ignore */
  }
}

/* ------------------------------- admin ------------------------------ */

export async function adminListJobs(): Promise<Job[]> {
  return read<Job[]>(LS_JOBS, demoJobs)
}

export async function adminSaveJob(job: Job): Promise<Job> {
  const all = read<Job[]>(LS_JOBS, demoJobs)
  const idx = all.findIndex((j) => j.id === job.id)
  const saved: Job = { ...job, updated_at: new Date().toISOString() }
  if (idx >= 0) all[idx] = saved
  else all.unshift(saved)
  write(LS_JOBS, all)
  return saved
}

export async function adminDeleteJob(id: string) {
  write(LS_JOBS, read<Job[]>(LS_JOBS, demoJobs).filter((j) => j.id !== id))
}

export async function adminListProducts(): Promise<Product[]> {
  return read<Product[]>(LS_PRODUCTS, demoProducts)
}

export async function adminSaveProduct(product: Product): Promise<Product> {
  const all = read<Product[]>(LS_PRODUCTS, demoProducts)
  const idx = all.findIndex((p) => p.id === product.id)
  const saved: Product = {
    ...product,
    price: Math.max(0, Math.round(product.price)),
    stock: Math.max(0, Math.round(product.stock)),
    updated_at: new Date().toISOString(),
  }
  if (idx >= 0) all[idx] = saved
  else all.unshift(saved)
  write(LS_PRODUCTS, all)
  return saved
}

export async function adminDeleteProduct(id: string) {
  write(LS_PRODUCTS, read<Product[]>(LS_PRODUCTS, demoProducts).filter((p) => p.id !== id))
}

export async function adminSaveProject(project: Project): Promise<Project> {
  const all = read<Project[]>(LS_PROJECTS, demoProjects)
  const idx = all.findIndex((p) => p.id === project.id)
  if (idx >= 0) all[idx] = project
  else all.unshift(project)
  write(LS_PROJECTS, all)
  return project
}

export async function adminDeleteProject(id: string) {
  write(LS_PROJECTS, read<Project[]>(LS_PROJECTS, demoProjects).filter((p) => p.id !== id))
}

/** Keeps several open tabs of the site in step with each other. */
export const subscribeDemoChange = (cb: () => void) => {
  const handler = (e: StorageEvent) => {
    if (e.key && e.key.startsWith('bishop-web-')) cb()
  }
  window.addEventListener('storage', handler)
  return () => window.removeEventListener('storage', handler)
}

/** Restores the seeded content and signs the partner out. */
export const resetDemoData = () => {
  ;[LS_JOBS, LS_PRODUCTS, LS_PROJECTS, LS_AUTH].forEach((k) => {
    try {
      localStorage.removeItem(k)
    } catch {
      /* ignore */
    }
  })
}
