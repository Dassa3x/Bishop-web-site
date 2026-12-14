import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { AlertCircle, ArrowRight, Check, ChevronLeft, CircleDashed, Clock3, Code2, LockKeyhole, Search, Wrench, X } from 'lucide-react'
import { BoardFilters, emptyFilters, filterServices, ServiceBoard, ServiceProgress, ServiceStats, ServiceTabs } from '../components/service-board'
import { TrackSearch } from '../components/track-search'
import { ApiError, lookupTicket, unlockTicket } from '../lib/api'
import { fmtDateLong } from '../lib/format'
import { useApp } from '../lib/store'
import { categories, findStage, kinds, stages } from '../lib/tracking-model'
import type { PrivateTrackingTicket, TrackingKind, TrackingTicket } from '../lib/tracking-model'

export default function TrackPage({ initialRef }: { initialRef?: string }) {
  const { t, lang, jobs, loading, error, live, demo, refresh, navigate } = useApp()
  const [kind, setKind] = useState<TrackingKind>(() => initialRef?.startsWith('BT-') ? 'repair' : 'project')
  const [view, setView] = useState<'selection' | 'dashboard'>(() => initialRef ? 'dashboard' : 'selection')
  const [filters, setFilters] = useState({ project: emptyFilters, repair: emptyFilters })
  const tabsId = useId()
  const tickets = jobs.filter(ticket => ticket.kind === kind)
  const visible = filterServices(tickets, filters[kind])

  useEffect(() => {
    if (initialRef?.startsWith('BT-')) {
      setKind('repair')
      setView('dashboard')
    } else if (initialRef?.startsWith('SW-')) {
      setKind('project')
      setView('dashboard')
    } else {
      setView('selection')
    }
  }, [initialRef])

  const openDashboard = (next: TrackingKind) => {
    setKind(next)
    setView('dashboard')
  }
  const backToServices = () => {
    setView('selection')
    if (initialRef) navigate('/track')
  }

  return (
    <div className="service-page">
      <section className="service-hero">
        <div className="wrap flex flex-wrap items-end justify-between gap-5 py-8 sm:py-12">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="eyebrow">{t('nav.track')}</span>
              {live && <span className="service-live"><span className="dot-live" />{t('common.live')}</span>}
              {demo && <span className="service-demo">{t('tracker.demo')}</span>}
            </div>
            <h1 className="mt-2.5 text-[30px] leading-[1.05] sm:text-[44px]">{view === 'selection' ? t('services.ask') : kinds[kind][lang]}</h1>
            <p className="mt-2.5 text-[15.5px] leading-relaxed text-slate-body">{view === 'selection' ? t('services.askHint') : t('tracker.subtitle')}</p>
          </div>
          {view === 'selection' && <div className="w-full min-w-0 sm:max-w-[440px]">
            <TrackSearch key={initialRef ?? ''} variant="page" initial={initialRef} prominent />
          </div>}
        </div>
      </section>

      <div className="wrap space-y-5 py-6 sm:space-y-6 sm:py-8">
        {initialRef && <TicketLookup key={initialRef} reference={initialRef} onClose={() => navigate('/track')} />}
        {error && (
          <div className="service-notice" role="alert">
            <AlertCircle size={17} />
            <span>{t('tracker.connectionError')}</span>
            <button type="button" onClick={() => void refresh()} className="btn btn-ghost btn-sm">{t('common.retry')}</button>
          </div>
        )}
        {view === 'selection' ? (
          <section aria-label={t('services.ask')} className="service-picker">
            {(['repair', 'project'] as const).map(value => {
              const Icon = value === 'repair' ? Wrench : Code2
              const count = jobs.filter(ticket => ticket.kind === value).length
              return (
                <button key={value} type="button" className="service-picker-card" onClick={() => openDashboard(value)}>
                  <span className="service-picker-icon" data-kind={value}><Icon size={22} aria-hidden="true" /></span>
                  <span className="service-picker-copy">
                    <span className="service-picker-title">{kinds[value][lang]}</span>
                    <span className="service-picker-description">{t(value === 'repair' ? 'tracker.repairCardHint' : 'tracker.projectCardHint')}</span>
                    <span className="service-picker-count">{count} {t('tracker.records')}</span>
                  </span>
                  <ArrowRight className="service-picker-arrow" size={18} aria-hidden="true" />
                </button>
              )
            })}
          </section>
        ) : (
          <div className="service-dashboard-layout service-enter">
            <aside className="service-dashboard-sidebar">
              <button type="button" className="btn btn-ghost btn-sm service-back-button" onClick={backToServices}>
                <ChevronLeft size={16} aria-hidden="true" />{t('common.back')}
              </button>
              <ServiceTabs kind={kind} id={tabsId} onChange={setKind} />
            </aside>
            <div role="tabpanel" id={tabsId + '-panel'} aria-labelledby={tabsId + '-' + kind} tabIndex={0} className="min-w-0">
              {loading ? <BoardSkeleton /> : (
                <div className="service-enter space-y-4" key={kind}>
                  {(!error || tickets.length > 0) && <ServiceStats tickets={tickets} kind={kind} />}
                  {(!error || tickets.length > 0) && <>
                    <BoardFilters kind={kind} filters={filters[kind]} onChange={next => setFilters(previous => ({ ...previous, [kind]: next }))} />
                    {!visible.length && <p className="service-empty" role="status">{t(tickets.length ? 'tracker.noMatches' : 'tracker.noServices')}</p>}
                    <ServiceBoard
                      kind={kind} tickets={visible}
                      onOpen={ticket => navigate({ name: 'track', ref: ticket.ref })}
                    />
                  </>}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function BoardSkeleton() {
  const { t } = useApp()
  return (
    <div className="space-y-4" role="status" aria-label={t('common.loading')}>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="service-skeleton h-22" />)}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="service-skeleton h-48" />)}
      </div>
    </div>
  )
}

function TicketLookup({ reference, onClose }: { reference: string; onClose: () => void }) {
  const { t, lang } = useApp()
  const [record, setRecord] = useState<TrackingTicket | PrivateTrackingTicket | null>(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [privateMessage, setPrivateMessage] = useState('')
  const [key, setKey] = useState('')
  const [unlockedKey, setUnlockedKey] = useState('')
  const [showPrivate, setShowPrivate] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const accessRequest = useRef<AbortController | null>(null)
  const panel = useRef<HTMLElement>(null)

  useEffect(() => {
    panel.current?.focus({ preventScroll: true })
    return () => accessRequest.current?.abort()
  }, [])

  useEffect(() => {
    const request = new AbortController()
    const refresh = async () => {
      try {
        const result = unlockedKey
          ? await unlockTicket(reference, unlockedKey, request.signal)
          : await lookupTicket(reference, request.signal)
        if (request.signal.aborted) return
        setRecord(result)
        setMessage('')
      } catch (error) {
        if (request.signal.aborted) return
        setRecord(null)
        setMessage(error instanceof ApiError && error.status === 404 ? 'notFound' : 'unavailable')
        if (unlockedKey && error instanceof ApiError && error.status === 404) {
          setPrivateMessage('invalid')
          setUnlockedKey('')
          setShowPrivate(true)
        }
      } finally {
        if (!request.signal.aborted) setLoading(false)
      }
    }
    void refresh()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 30_000)
    return () => { request.abort(); window.clearInterval(timer) }
  }, [reference, unlockedKey])

  const unlock = async (event: FormEvent) => {
    event.preventDefault()
    accessRequest.current?.abort()
    const request = new AbortController()
    accessRequest.current = request
    setUnlocking(true)
    setPrivateMessage('')
    try {
      const result = await unlockTicket(reference, key.trim(), request.signal)
      if (request.signal.aborted) return
      setUnlockedKey(key.trim())
      setRecord(result)
      setKey('')
      setMessage('')
      setShowPrivate(false)
    } catch (error) {
      if (!request.signal.aborted) setPrivateMessage(error instanceof ApiError && error.status === 404 ? 'invalid' : 'unavailable')
    } finally {
      if (!request.signal.aborted) setUnlocking(false)
    }
  }

  const detail = record && 'updates' in record ? record : null
  const stage = record && findStage(record.kind, record.stage)
  const category = record && categories[record.kind][record.category][lang]

  return (
    <section ref={panel} tabIndex={-1} aria-labelledby="service-lookup-heading" className="service-lookup service-enter" data-tone={stage ? stage.tone : undefined}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow break-all">{reference}</p>
          <h2 id="service-lookup-heading" className="mt-1.5 text-xl">{detail?.title || detail?.model || category || t('tracker.result')}</h2>
        </div>
        <button type="button" aria-label={t('common.close')} className="btn btn-ghost btn-icon shrink-0" onClick={onClose}><X size={16} /></button>
      </header>
      {loading && <div className="mt-4 service-skeleton h-20" role="status" aria-label={t('common.loading')} />}
      {message && <div className="mt-4 service-notice" role="status">
        <Search size={16} />
        {t(message === 'notFound' ? 'tracker.notFound' : 'tracker.connectionError')}
      </div>}
      {record && stage && (
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <div className="space-y-3.5">
            <div className="service-details">
              <p className="text-[13px] text-slate-body">{t('tracker.status')}</p>
              <p className="mt-1 text-[16px] font-semibold">{stage[lang]}</p>
              <div className="mt-2.5"><ServiceProgress progress={record.progress} /></div>
              {record.dueOn && <p className="mt-2.5 text-[12px] text-slate-body">{t('tracker.estimate')} {fmtDateLong(record.dueOn, lang)}</p>}
            </div>
            <div className="service-details">
              <h3 className="text-[13px]">{t('tracker.latestUpdate')}</h3>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-[15px] text-slate-body">{detail?.updates[0]?.text || stage[lang]}</p>
              <p className="mt-1 text-[11px] text-muted">{fmtDateLong(detail?.updates[0]?.at || record.updatedAt, lang)}</p>
            </div>
            {detail?.issue && <p className="whitespace-pre-wrap break-words text-[15px] text-slate-body">{detail.issue}</p>}
          </div>
          <Timeline ticket={record} />
        </div>
      )}
      {!loading && !detail && (
        <div className="mt-4 border-t border-line pt-4">
          {showPrivate ? (
            <form className="flex flex-wrap items-end gap-2.5" onSubmit={unlock}>
              <label className="min-w-0 flex-[1_1_230px]">
                <span className="label">{t('tracker.accessKey')}</span>
                <input className="field" type="password" required maxLength={160} value={key} autoComplete="off" onChange={event => setKey(event.target.value)} />
              </label>
              <button type="submit" className="btn btn-primary btn-sm" disabled={unlocking}>
                {t(unlocking ? 'common.loading' : 'tracker.unlock')}<ArrowRight size={14} />
              </button>
              {privateMessage && <p role="alert" className="w-full text-[12px] text-red-800">{t(privateMessage === 'invalid' ? 'tracker.privateError' : 'tracker.connectionError')}</p>}
            </form>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPrivate(true)}>
              <LockKeyhole size={15} />{t('tracker.privateAccess')}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function Timeline({ ticket }: { ticket: TrackingTicket }) {
  const { lang, t } = useApp()
  const workflow = stages[ticket.kind]
  const current = workflow.findIndex(stage => stage.id === ticket.stage)
  return (
    <div className="service-details">
      <h3 className="mb-3 text-[13px]">{t('tracker.timeline')}</h3>
      <ol className="service-timeline">
        {workflow.map((stage, index) => {
          const done = ticket.completedStages.includes(stage.id) || (index === current && ticket.stage === 'completed')
          const state = done ? 'done' : index === current ? 'current' : index < current ? 'skipped' : 'pending'
          const Icon = state === 'done' ? Check : state === 'current' ? Clock3 : CircleDashed
          return (
            <li key={stage.id} data-state={state} aria-current={index === current ? 'step' : undefined}>
              <span className="service-timeline-icon"><Icon size={14} aria-hidden="true" /></span>
              <span>{stage[lang]}</span>
              <span className="service-timeline-label">{t(state === 'done' ? 'track.done' : state === 'current' ? 'tracker.current' : state === 'skipped' ? 'tracker.skipped' : 'track.pending')}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
