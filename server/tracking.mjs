import { randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto'
import { categories, normaliseTrackingRef, priorities, stages, updateStage } from '../src/lib/tracking-model.ts'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export const digest = value => createHash('sha256').update(value).digest('hex')

export const tokenMatches = (token, hash) =>
  typeof token === 'string' && token.length <= 160 && typeof hash === 'string' &&
  timingSafeEqual(Buffer.from(digest(token), 'hex'), Buffer.from(hash, 'hex'))

export function textField(value, max, label, required = false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new HttpError(400, 'Enter a valid ' + label + '.')
  }
  return value.trim()
}

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Colombo' })

function serviceDate(value, optional = false) {
  if (optional && !value) return null
  const time = Date.parse(value)
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, 'Enter a valid service date.')
  }
  return value
}

const workflowIndex = (kind, id) => stages[kind].findIndex(stage => stage.id === id)
const legacyWorkflows = {
  project: ['request', 'planning', 'design', 'development', 'review', 'completed'],
  repair: ['received', 'diagnosing', 'approval', 'parts', 'repairing', 'quality', 'ready', 'completed'],
}
const legacyStage = { project: { review: 'testing' }, repair: { approval: 'parts' } }
const normaliseTicket = record => {
  const stage = legacyStage[record.kind]?.[record.stage] ?? record.stage
  const workflow = stage === record.stage ? stages[record.kind].map(item => item.id) : legacyWorkflows[record.kind]
  const index = workflow.indexOf(record.stage)
  const completedStages = Array.isArray(record.completedStages)
    ? record.completedStages
    : workflow.slice(0, Math.max(index, 0))
  const validStages = new Set(stages[record.kind].map(item => item.id))
  const reachedStages = [...new Set(completedStages.map(id => legacyStage[record.kind]?.[id] ?? id))]
  return {
    ...record,
    stage,
    completedStages: reachedStages.filter(id => id !== stage && validStages.has(id)),
  }
}
const completedFor = record => record.completedStages ?? stages[record.kind].slice(0, workflowIndex(record.kind, record.stage)).map(stage => stage.id)

const publicView = record => ({
  ref: record.ref,
  kind: record.kind,
  category: record.category,
  stage: record.stage,
  completedStages: completedFor(record),
  progress: record.progress,
  priority: record.priority,
  assigned: Boolean(record.assignee),
  startedOn: record.startedOn,
  dueOn: record.dueOn,
  updatedAt: record.updatedAt,
  completedAt: record.completedAt,
  latestUpdate: record.updates?.[0] ? { text: record.updates[0].text, at: record.updates[0].at } : null,
  demo: record.demo,
})

const customerView = record => ({
  ...publicView(record),
  title: record.title,
  model: record.model,
  issue: record.issue,
  updates: record.updates,
})

export function createTrackingStore(db, demo) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS tickets (id TEXT PRIMARY KEY, ref TEXT NOT NULL UNIQUE, payload TEXT NOT NULL, secret_hash TEXT);'
  )
  const find = db.prepare('SELECT payload, secret_hash FROM tickets WHERE ref = ?')
  const byId = db.prepare('SELECT payload, secret_hash FROM tickets WHERE id = ?')
  const list = db.prepare('SELECT payload FROM tickets')
  const insert = db.prepare('INSERT INTO tickets (id, ref, payload, secret_hash) VALUES (?, ?, ?, ?)')
  const replace = db.prepare('UPDATE tickets SET payload = ?, secret_hash = ? WHERE id = ?')

  const all = () => list.all().map(row => normaliseTicket(JSON.parse(row.payload)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const board = () => all().filter(record => record.published && !record.archived).map(publicView)

  if (demo && all().length === 0) {
    db.exec('BEGIN IMMEDIATE')
    try {
      for (const kind of ['project', 'repair']) {
        stages[kind].forEach((stage, index) => {
          const id = randomUUID()
          const ref = kind === 'repair' ? 'BT-' + (1042 + index) : 'SW-' + (205 + index)
          const updatedAt = new Date(Date.now() - index * 3_600_000).toISOString()
          const ticket = updateStage({
            id, ref, kind, category: Object.keys(categories[kind])[index % 7], stage: stage.id,
            progress: 0, priority: index % 3 === 0 ? 'high' : 'normal', assignee: 'Demo team',
            startedOn: today(), dueOn: null, updatedAt, completedAt: stage.id === 'completed' ? updatedAt : null,
            demo: true, published: true, archived: false, version: 1,
            updates: [{ text: stage.id === 'completed' ? 'Service completed.' : 'Your service is progressing through the workshop.', at: updatedAt }],
            title: '', model: '', issue: '', internalNotes: '', customerName: '', customerPhone: '',
          }, stage.id)
          insert.run(id, ref, JSON.stringify(ticket), null)
        })
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  function lookup(reference, key = '') {
    const ref = normaliseTrackingRef(textField(reference, 64, 'tracking ID', true))
    const row = find.get(ref)
    const record = row && normaliseTicket(JSON.parse(row.payload))
    if (key) {
      if (!record || !tokenMatches(key, row.secret_hash)) {
        throw new HttpError(404, 'The tracking ID or private access key was not recognised.')
      }
      return customerView(record)
    }
    if (!record || !record.published || record.archived) throw new HttpError(404, 'No public record matches that ID.')
    return publicView(record)
  }

  function save(draft, id) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const row = id && byId.get(id)
      if (id && !row) throw new HttpError(404, 'This ticket no longer exists.')
      const previous = row && normaliseTicket(JSON.parse(row.payload))
      if (previous && draft.version !== previous.version) {
        throw new HttpError(409, 'This ticket changed. Refresh and try again.')
      }
      const kind = previous?.kind ?? draft.kind
      if (!Object.hasOwn(stages, kind) || draft.kind !== kind || !Object.hasOwn(categories[kind], draft.category) ||
        !stages[kind].some(stage => stage.id === draft.stage) || !Object.hasOwn(priorities, draft.priority)) {
        throw new HttpError(400, 'Choose a category, workflow stage and priority for this service.')
      }
      if (!Number.isInteger(draft.progress) || draft.progress < 0 || draft.progress > 100) {
        throw new HttpError(400, 'Progress must be a whole number from 0 to 100.')
      }
      const now = new Date().toISOString()
      const ticketId = id || randomUUID()
      const prefix = kind === 'repair' ? 'BT-' : 'SW-'
      let ref = previous?.ref
      if (!ref) {
        const supplied = textField(draft.ref ?? '', 24, 'tracking ID')
        ref = supplied ? normaliseTrackingRef(supplied) : prefix + randomBytes(6).toString('hex').toUpperCase()
        if (!ref.startsWith(prefix) || ref.length <= prefix.length || find.get(ref)) {
          throw new HttpError(409, 'Choose an unused tracking ID with the ' + prefix + ' prefix.')
        }
      }
      const startedOn = serviceDate(draft.startedOn)
      const dueOn = serviceDate(draft.dueOn, true)
      if (dueOn && dueOn < startedOn) throw new HttpError(400, 'The estimate must be on or after the start date.')
      const customerUpdate = textField(draft.customerUpdate ?? '', 2000, 'customer update')
      const updates = previous?.updates ?? []
      const complete = draft.stage === 'completed'
      const stageIndex = workflowIndex(kind, draft.stage)
      const reached = previous ? [...completedFor(previous), previous.stage] : []
      const completedStages = stages[kind].slice(0, stageIndex).filter(stage => reached.includes(stage.id)).map(stage => stage.id)
      const ticket = {
        id: ticketId, ref, kind, startedOn, dueOn,
        category: draft.category, stage: draft.stage, priority: draft.priority, completedStages,
        progress: complete ? 100 : Math.min(draft.progress, 99),
        title: textField(draft.title, 160, 'service title', kind === 'project'),
        model: textField(draft.model, 160, 'device model'),
        issue: textField(draft.issue, 2000, 'issue description'),
        assignee: textField(draft.assignee, 100, 'assigned team member'),
        customerName: textField(draft.customerName, 160, 'customer name'),
        customerPhone: textField(draft.customerPhone, 40, 'customer phone'),
        internalNotes: textField(draft.internalNotes, 6000, 'internal notes'),
        assigned: Boolean(draft.assignee?.trim()),
        archived: draft.archived === true,
        published: draft.published === true,
        demo,
        version: (previous?.version ?? 0) + 1,
        updatedAt: now,
        completedAt: complete ? previous?.completedAt ?? now : null,
        updates: customerUpdate ? [{ text: customerUpdate, at: now }, ...updates].slice(0, 100) : updates,
      }
      const accessKey = (!row || draft.rotateKey === true) ? randomBytes(24).toString('base64url') : undefined
      const hash = accessKey ? digest(accessKey) : row.secret_hash
      if (row) replace.run(JSON.stringify(ticket), hash, ticketId)
      else insert.run(ticketId, ref, JSON.stringify(ticket), hash)
      db.exec('COMMIT')
      return { ticket, accessKey }
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  return { all, board, lookup, save }
}
