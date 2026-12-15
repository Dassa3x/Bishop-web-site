import type { Product, Project, Pulse } from './types'
import type { AdminTrackingTicket, PrivateTrackingTicket, TicketDraft, TrackingTicket } from './tracking-model'
import { cloudTrackingLookup, supabaseConfigured } from './supabase'

type SiteSnapshot = { tickets: TrackingTicket[]; products: Product[]; projects: Project[]; demo: boolean }

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

async function api<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(12_000)
  const response = await fetch('/api' + path, {
    method, signal: signal ? AbortSignal.any([signal, timeout]) : timeout, cache: 'no-store',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new ApiError(503, 'The website service is temporarily unavailable.')
  }
  const data = await response.json()
  if (!response.ok) throw new ApiError(response.status, data.error || 'The website service is temporarily unavailable.')
  return data as T
}

export const fetchSite = () => api<SiteSnapshot>('/site')
export async function lookupTicket(ref: string, signal?: AbortSignal): Promise<TrackingTicket> {
  if (supabaseConfigured) {
    try { return await cloudTrackingLookup(ref) }
    catch (error) { throw new ApiError(/too many lookups/i.test(error instanceof Error ? error.message : '') ? 429 : 404, error instanceof Error ? error.message : 'Tracking lookup failed.') }
  }
  return api<TrackingTicket>('/tracking?ref=' + encodeURIComponent(ref), 'GET', undefined, signal)
}
export async function unlockTicket(ref: string, key: string, signal?: AbortSignal): Promise<PrivateTrackingTicket> {
  if (supabaseConfigured) return cloudTrackingLookup(ref)
  return api<PrivateTrackingTicket>('/tracking/access', 'POST', { ref, key }, signal)
}

export const getSessionEmail = async () => (await api<{ email: string | null }>('/session')).email
export const signIn = (username: string, password: string) => api<{ email: string }>('/session', 'POST', { username, password })
export const signOut = () => api('/session', 'DELETE')

export const adminListTickets = () => api<AdminTrackingTicket[]>('/admin/tickets')
export const adminSaveTicket = (ticket: TicketDraft) => {
  const endpoint = ticket.id ? '/admin/tickets/' + encodeURIComponent(ticket.id) : '/admin/tickets'
  return api<{ ticket: AdminTrackingTicket; accessKey?: string }>(endpoint, ticket.id ? 'PUT' : 'POST', ticket)
}
export const adminListProducts = () => api<Product[]>('/admin/products')
export const adminSaveProduct = (product: Product) => api<Product>('/admin/products/' + encodeURIComponent(product.id), 'PUT', product)
export const adminDeleteProduct = (id: string) => api('/admin/products/' + encodeURIComponent(id), 'DELETE')
export const adminUploadProductImage = (type: string, data: string) => api<{ image_url: string }>('/admin/uploads', 'POST', { type, data })

export function pulseFromJobs(jobs: TrackingTicket[]): Pulse {
  const weekAgo = Date.now() - 7 * 86_400_000
  return {
    repairsOpen: jobs.filter(job => job.kind === 'repair' && job.stage !== 'completed').length,
    buildsOpen: jobs.filter(job => job.kind === 'project' && job.stage !== 'completed').length,
    doneThisWeek: jobs.filter(job => job.completedAt && new Date(job.completedAt).getTime() >= weekAgo).length,
    updatedAt: jobs.reduce((latest, job) => job.updatedAt > latest ? job.updatedAt : latest, ''),
  }
}
