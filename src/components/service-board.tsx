import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Activity, ArrowUpRight, CheckCircle2, ChevronLeft, ChevronRight, Code2, Inbox, Package, Search, Timer, Wrench } from 'lucide-react'
import { useApp } from '../lib/store'
import { fmtDate, fmtRelative } from '../lib/format'
import { categories, findStage, kinds, normaliseTrackingRef, priorities, stages } from '../lib/tracking-model'
import type { AdminTrackingTicket, TrackingKind, TrackingTicket } from '../lib/tracking-model'

export function ServiceTabs({ kind, onChange, id }: {
  kind: TrackingKind
  onChange: (kind: TrackingKind) => void
  id: string
}) {
  const { lang } = useApp()
  const tabs = useRef<HTMLDivElement>(null)
  const onKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 'project' : event.key === 'End' ? 'repair' : kind === 'project' ? 'repair' : 'project'
    onChange(next)
    tabs.current?.querySelector<HTMLButtonElement>('[data-kind="' + next + '"]')?.focus()
  }

  return (
    <div ref={tabs} role="tablist" aria-label={lang === 'si' ? 'සේවා වර්ග' : 'Service types'} className="service-tabs" data-active={kind}>
      {(['project', 'repair'] as const).map(value => {
        const Icon = value === 'project' ? Code2 : Wrench
        return (
          <button
            id={id + '-' + value} key={value} type="button" role="tab" data-kind={value}
            aria-selected={kind === value} aria-controls={id + '-panel'} tabIndex={kind === value ? 0 : -1}
            onKeyDown={onKey} onClick={() => onChange(value)}
          >
            <Icon size={17} aria-hidden="true" />
            {kinds[value][lang]}
          </button>
        )
      })}
    </div>
  )
}

function AnimatedCount({ value }: { value: number }) {
  const shown = useRef(0)
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCount(value)
      shown.current = value
      return
    }
    const from = shown.current
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const elapsed = Math.min((now - start) / 260, 1)
      const next = Math.round(from + (value - from) * elapsed)
      setCount(next)
      shown.current = next
      if (elapsed < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <><span aria-hidden="true">{count}</span><span className="sr-only">{value}</span></>
}

export function ServiceStats({ tickets, kind }: { tickets: TrackingTicket[]; kind: TrackingKind }) {
  const { t } = useApp()
  const active = tickets.filter(ticket => ticket.stage !== 'completed').length
  const inStage = (stage: string) => tickets.filter(ticket => ticket.stage === stage).length
  const stats = kind === 'project'
    ? [
        { label: t('tracker.activeProjects'), value: active, icon: Activity, tone: 'blue' },
        { label: t('tracker.inDevelopment'), value: inStage('development'), icon: Code2, tone: 'purple' },
        { label: t('tracker.underTesting'), value: inStage('testing'), icon: Timer, tone: 'lavender' },
        { label: t('tracker.completedProjects'), value: inStage('completed'), icon: CheckCircle2, tone: 'green' },
      ]
    : [
        { label: t('tracker.receivedDevices'), value: inStage('received'), icon: Inbox, tone: 'cyan' },
        { label: t('tracker.activeRepairs'), value: active, icon: Wrench, tone: 'green' },
        { label: t('tracker.waitingParts'), value: inStage('parts'), icon: Package, tone: 'orange' },
        { label: t('tracker.readyCollect'), value: inStage('ready'), icon: CheckCircle2, tone: 'green' },
      ]

  return (
    <dl className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
      {stats.map(stat => (
        <div key={stat.label} data-tone={stat.tone} className="service-stat">
          <dt><stat.icon size={16} aria-hidden="true" /><span>{stat.label}</span></dt>
          <dd><AnimatedCount value={stat.value} /></dd>
        </div>
      ))}
    </dl>
  )
}

export type ServiceFilters = { query: string; category: string; stage: string; priority: string; assignee: string; from: string; to: string }
export const emptyFilters: ServiceFilters = { query: '', category: '', stage: '', priority: '', assignee: '', from: '', to: '' }

export function filterServices<T extends TrackingTicket>(tickets: T[], filters: ServiceFilters, admin = false) {
  const query = filters.query.trim().toLowerCase()
  const id = normaliseTrackingRef(query)
  return tickets.filter(ticket => {
    const record = admin && 'assignee' in ticket ? ticket as T & AdminTrackingTicket : null
    return (
      (!query || (id && ticket.ref.includes(id)) || (record && [record.title, record.model, record.customerName, record.customerPhone].some(value => value.toLowerCase().includes(query)))) &&
      (!filters.category || ticket.category === filters.category) &&
      (!filters.stage || ticket.stage === filters.stage) &&
      (!filters.priority || ticket.priority === filters.priority) &&
      (!filters.assignee || record?.assignee === filters.assignee) &&
      (!filters.from || ticket.startedOn >= filters.from) &&
      (!filters.to || ticket.startedOn <= filters.to)
    )
  })
}

export function BoardFilters({ kind, filters, onChange, assignees }: {
  kind: TrackingKind
  filters: ServiceFilters
  onChange: (filters: ServiceFilters) => void
  assignees?: string[]
}) {
  const { t, lang } = useApp()
  const set = (key: keyof ServiceFilters, value: string) => onChange({ ...filters, [key]: value })
  const reset = () => onChange(emptyFilters)
  return (
    <div className="service-filters">
      <label className="sm:col-span-2 lg:col-span-1">
        <span>{assignees ? t('admin.search') : t('tracker.trackingId')}</span>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" size={14} />
          <input className="field pl-8" type="search" maxLength={100} value={filters.query} onChange={e => set('query', e.target.value)} placeholder={t('common.search')} />
        </div>
      </label>
      <label>
        <span>{t(kind === 'repair' ? 'tracker.deviceCategory' : 'tracker.projectCategory')}</span>
        <select className="field" value={filters.category} onChange={e => set('category', e.target.value)}>
          <option value="">{t('common.all')}</option>
          {Object.entries(categories[kind]).map(([key, label]) => <option value={key} key={key}>{label[lang]}</option>)}
        </select>
      </label>
      <label>
        <span>{t('tracker.status')}</span>
        <select className="field" value={filters.stage} onChange={e => set('stage', e.target.value)}>
          <option value="">{t('common.all')}</option>
          {stages[kind].map(stage => <option value={stage.id} key={stage.id}>{stage[lang]}</option>)}
        </select>
      </label>
      <label>
        <span>{t('tracker.priority')}</span>
        <select className="field" value={filters.priority} onChange={e => set('priority', e.target.value)}>
          <option value="">{t('common.all')}</option>
          {Object.entries(priorities).map(([key, label]) => <option value={key} key={key}>{label[lang]}</option>)}
        </select>
      </label>
      {assignees && (
        <label>
          <span>{t('tracker.assigned')}</span>
          <select className="field" value={filters.assignee} onChange={e => set('assignee', e.target.value)}>
            <option value="">{t('common.all')}</option>
            {assignees.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
      )}
      <label>
        <span>{t('tracker.dateFrom')}</span>
        <input className="field" type="date" max={filters.to || undefined} value={filters.from} onChange={e => set('from', e.target.value)} />
      </label>
      <label>
        <span>{t('tracker.dateTo')}</span>
        <input className="field" type="date" min={filters.from || undefined} value={filters.to} onChange={e => set('to', e.target.value)} />
      </label>
      <button type="button" onClick={reset} className="btn btn-ghost btn-sm self-end">{t('tracker.resetFilters')}</button>
    </div>
  )
}

export function ServiceProgress({ progress }: { progress: number }) {
  const { t } = useApp()
  return (
    <div className="service-progress-group">
      <div className="service-progress" role="progressbar" aria-label={t('tracker.progress')} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: progress + '%' }} />
      </div>
      <span aria-hidden="true">{progress}%</span>
    </div>
  )
}

export function ServiceBoard<T extends TrackingTicket>({ kind, tickets, onOpen, onMove }: {
  kind: TrackingKind
  tickets: T[]
  onOpen: (ticket: T) => void
  onMove?: (ticket: T, stage: string) => void
}) {
  const { lang, t } = useApp()
  const scroll = useRef<HTMLDivElement>(null)
  const dragged = useRef<T | null>(null)
  const [target, setTarget] = useState('')
  const [position, setPosition] = useState({ start: true, end: false })
  const recalculate = () => {
    const el = scroll.current
    if (!el) return
    setPosition({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 })
  }
  useEffect(() => {
    const observer = new ResizeObserver(recalculate)
    if (scroll.current) observer.observe(scroll.current)
    recalculate()
    return () => observer.disconnect()
  }, [kind])
  const moveScroll = (direction: number) => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    const column = scroll.current?.querySelector<HTMLElement>('.service-column')
    scroll.current?.scrollBy({ left: ((column?.offsetWidth ?? 240) + 12) * direction, behavior })
  }

  return (
    <section aria-label={t('tracker.workflow')} className="service-board">
      <div className="service-board-header">
        <h2>{t('tracker.workflow')}</h2>
        <div className="flex gap-1">
          <button type="button" onClick={() => moveScroll(-1)} disabled={position.start} aria-label={t('tracker.previousColumns')}><ChevronLeft size={17} /></button>
          <button type="button" onClick={() => moveScroll(1)} disabled={position.end} aria-label={t('tracker.nextColumns')}><ChevronRight size={17} /></button>
        </div>
      </div>
      <div ref={scroll} tabIndex={0} aria-label={t('tracker.workflow')} role="region" className="service-scroll" onScroll={recalculate}>
        {stages[kind].map(stage => {
          const cards = tickets.filter(ticket => ticket.stage === stage.id)
          return (
            <section
              key={stage.id} className="service-column" data-tone={stage.tone} data-drop={target === stage.id || undefined}
              onDragOver={onMove ? event => {
                if (!dragged.current) return
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
                setTarget(stage.id)
              } : undefined}
              onDragLeave={onMove ? event => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTarget('')
              } : undefined}
              onDrop={onMove ? event => {
                event.preventDefault()
                const ticket = dragged.current
                dragged.current = null
                setTarget('')
                if (ticket && ticket.stage !== stage.id) onMove(ticket, stage.id)
              } : undefined}
            >
              <header>
                <span className="service-stage-dot" aria-hidden="true" />
                <h3>{stage[lang]}</h3>
                <span className="service-count" aria-label={cards.length + ' ' + t('tracker.records')}>{cards.length}</span>
              </header>
              <div className="service-card-stack">
                {cards.map(ticket => (
                  <ServiceCard
                    key={ticket.ref} ticket={ticket} onOpen={() => onOpen(ticket)} draggable={Boolean(onMove)}
                    onDragStart={event => {
                      dragged.current = ticket
                      event.dataTransfer.effectAllowed = 'move'
                      event.dataTransfer.setData('text/plain', ticket.ref)
                    }}
                    onDragEnd={() => { dragged.current = null; setTarget('') }}
                  />
                ))}
                {!cards.length && <div className="service-column-empty">{t('tracker.emptyStage')}</div>}
              </div>
            </section>
          )
        })}
      </div>
    </section>
  )
}

function ServiceCard({ ticket, onOpen, draggable, onDragStart, onDragEnd }: {
  ticket: TrackingTicket
  onOpen: () => void
  draggable: boolean
  onDragStart: React.DragEventHandler<HTMLElement>
  onDragEnd: React.DragEventHandler<HTMLElement>
}) {
  const { lang, t } = useApp()
  const record = 'assignee' in ticket ? ticket as AdminTrackingTicket : null
  const category = categories[ticket.kind][ticket.category][lang]
  const title = record ? (ticket.kind === 'repair' ? record.model : record.title) || category : category
  const assignee = record ? record.assignee : ticket.assigned ? t(ticket.kind === 'repair' ? 'tracker.repairTeam' : 'tracker.softwareTeam') : ''
  return (
    <article className="service-card" draggable={draggable} onDragStart={draggable ? onDragStart : undefined} onDragEnd={draggable ? onDragEnd : undefined}>
      <div className="service-card-top">
        <span className="font-tabular">{ticket.ref}</span>
        <span className="service-priority" data-priority={ticket.priority}>{priorities[ticket.priority][lang]}</span>
      </div>
      <div className="service-card-tags">
        <span className="service-card-stage">{findStage(ticket.kind, ticket.stage)[lang]}</span>
        <span className="service-card-category">{category}</span>
      </div>
      <h4><button type="button" onClick={onOpen} aria-label={t('tracker.openRecord') + ' ' + ticket.ref}>{title}<ArrowUpRight size={14} aria-hidden="true" /></button></h4>
      <p className="text-[11px] text-slate-body">{assignee || t('tracker.unassigned')}</p>
      <p className="service-card-update">
        {ticket.latestUpdate ? <>
          <span>{ticket.latestUpdate.text}</span>
          <time dateTime={ticket.latestUpdate.at}>{fmtRelative(ticket.latestUpdate.at, lang)}</time>
        </> : <span>{t('tracker.noPublicUpdate')}</span>}
      </p>
      <ServiceProgress progress={ticket.progress} />
      <div className="service-card-meta">
        <span>{t(ticket.kind === 'repair' ? 'tracker.receivedOn' : 'tracker.startedOn')} {fmtDate(ticket.startedOn, lang)}</span>
        {ticket.dueOn && <span>{t('tracker.estimate')} {fmtDate(ticket.dueOn, lang)}</span>}
        <span>{t('tracker.updated')} {fmtDate(ticket.updatedAt, lang)}</span>
      </div>
    </article>
  )
}

export function PublicServiceRow({ ticket, onOpen }: { ticket: TrackingTicket; onOpen: () => void }) {
  const { lang } = useApp()
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left hover:bg-mist">
      {ticket.kind === 'repair' ? <Wrench size={16} className="shrink-0 text-emerald-deep" /> : <Code2 size={16} className="shrink-0 text-emerald-deep" />}
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-semibold" style={{ overflowWrap: 'anywhere' }}>{categories[ticket.kind][ticket.category][lang]}</span>
        <span className="block text-[10.5px] text-muted">{ticket.ref}</span>
      </span>
      <span className="min-w-0 text-right text-[10.5px] text-slate-body">{findStage(ticket.kind, ticket.stage)[lang]}</span>
      <ChevronRight size={14} className="shrink-0" aria-hidden="true" />
    </button>
  )
}
