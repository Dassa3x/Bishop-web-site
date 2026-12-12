import { normaliseTrackingRef, updateStage } from './tracking-model'
import type { TicketDraft } from './tracking-model'
import type { Job } from './types'

const seededIds = new Set(['r1', 'r2', 'r3', 'r4', 'r5', 'p1', 'p2', 'p3'])

function legacyStage(job: Job) {
  const done = job.milestones.filter(step => step.done).length
  if (job.status === 'done') return 'completed'
  if (job.kind === 'project') {
    if (job.status === 'queued') return 'request'
    if (done >= 4) return 'testing'
    if (done >= 3) return 'development'
    if (done >= 2) return 'design'
    return 'planning'
  }
  if (job.status === 'queued') return 'received'
  if (done >= 6) return 'ready'
  if (done >= 4) return 'quality'
  if (job.status === 'waiting') return done >= 3 ? 'parts' : 'diagnosing'
  return done >= 3 ? 'repairing' : 'diagnosing'
}

function legacyCategory(job: Job) {
  const description = (job.title + ' ' + job.device).toLowerCase()
  if (job.kind === 'project') {
    if (description.includes('pos')) return 'pos'
    if (description.includes('website')) return 'website'
    return 'custom'
  }
  if (/laptop|notebook|macbook/.test(description)) return 'laptop'
  if (/desktop|tower/.test(description)) return 'desktop'
  if (/printer/.test(description)) return 'printer'
  return 'other'
}

function dateOnly(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return null
  return new Date(value).toLocaleDateString('sv-SE', { timeZone: 'Asia/Colombo' })
}

export function readLegacyTickets(): TicketDraft[] {
  try {
    const local = JSON.parse(localStorage.getItem('bishop-web-jobs-v1') ?? '[]') as Job[]
    if (!Array.isArray(local)) return []
    const records: TicketDraft[] = []
    for (const job of local) {
      if (!job || typeof job.id !== 'string' || seededIds.has(job.id) ||
        (job.kind !== 'repair' && job.kind !== 'project') || !Array.isArray(job.milestones) ||
        !Array.isArray(job.notes) || typeof job.ref !== 'string') continue
      const ref = normaliseTrackingRef(job.ref)
      const prefix = job.kind === 'repair' ? 'BT-' : 'SW-'
      if (!ref.startsWith(prefix)) continue
      const startedOn = dateOnly(job.received_at) ?? new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Colombo' })
      const dueOn = dateOnly(job.due_at)
      const draft: TicketDraft = {
        id: '', ref, kind: job.kind, version: 0, category: legacyCategory(job),
        stage: '', progress: 0, priority: 'normal', startedOn,
        dueOn: dueOn && dueOn >= startedOn ? dueOn : null,
        title: (job.title || job.title_si || ref).slice(0, 160),
        model: (job.device || '').slice(0, 160), issue: '', assignee: '',
        customerName: (job.customer_name || '').slice(0, 160), customerPhone: '',
        internalNotes: job.notes.map(note => [note.at, note.body, note.body_si].filter(Boolean).join(' · ')).join('\n').slice(0, 6000),
        published: false, archived: false,
      }
      records.push(updateStage(draft, legacyStage(job)))
    }
    return records
  } catch {
    return []
  }
}
