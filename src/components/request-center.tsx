import { useEffect, useState } from 'react'
import { Gamepad2, Laptop, Plus, Send, Smartphone, Trash2, X } from 'lucide-react'
import { buildGameRequestMessage, buildProductRequestMessage, waGameLink } from '../lib/game-logic'
import { useApp } from '../lib/store'

export type RequestKind = 'game' | 'accessory' | 'part' | 'build'

const KINDS: { id: RequestKind; title: string; description: string; Icon: typeof Gamepad2 }[] = [
  { id: 'game', title: 'Request a Game', description: 'Tell us the title, version and your PC specs.', Icon: Gamepad2 },
  { id: 'accessory', title: 'Request a Mobile Accessory', description: 'Chargers, cables, earbuds, power banks and more.', Icon: Smartphone },
  { id: 'part', title: 'Request a Computer Part', description: 'SSD, RAM, keyboards, mice, monitors and spares.', Icon: Laptop },
  { id: 'build', title: 'Request a Custom PC Build', description: 'Share your budget and intended use — we will spec it.', Icon: Laptop },
]

type Props = {
  initialKind?: RequestKind
  initialTitle?: string
  compact?: boolean
}

/**
 * One professional customer request centre. No registration — every request is
 * handed to WhatsApp as a reviewable draft that the customer sends themselves.
 */
export function RequestCenter({ initialKind = 'game', initialTitle = '', compact = false }: Props) {
  const { t } = useApp()
  const [kind, setKind] = useState<RequestKind>(initialKind)
  const [titles, setTitles] = useState<string[]>(initialTitle ? [initialTitle] : [''])
  const [gameFields, setGameFields] = useState({ version: '', device: 'PC', processor: '', ram: '', graphics: '', message: '' })
  const [productFields, setProductFields] = useState({ name: '', brand: '', model: '', budget: '', message: '', pc: '' })
  const [buildFields, setBuildFields] = useState({
    budget: '', purpose: 'Gaming', cpu: 'No preference', software: '', monitor: 'No', accessories: 'No', condition: 'New', message: '',
  })
  const [error, setError] = useState('')

  useEffect(() => {
    if (initialTitle) setTitles(current => current[0]?.trim() ? current : [initialTitle])
  }, [initialTitle])

  const patchTitle = (index: number, value: string) => setTitles(current => current.map((item, i) => (i === index ? value : item)))
  const addTitle = () => setTitles(current => [...current, ''])
  const removeTitle = (index: number) => setTitles(current => current.length === 1 ? [''] : current.filter((_, i) => i !== index))

  const buildMessage = (): string | null => {
    if (kind === 'game') {
      const cleaned = titles.map(item => item.trim()).filter(Boolean)
      if (!cleaned.length) { setError('Add at least one game title.'); return null }
      return buildGameRequestMessage({
        titles: cleaned, version: gameFields.version, device: gameFields.device,
        processor: gameFields.processor, ram: gameFields.ram, graphics: gameFields.graphics,
        storage: '', message: gameFields.message,
      })
    }
    if (kind === 'accessory' || kind === 'part') {
      if (!productFields.name.trim()) { setError(kind === 'accessory' ? 'Enter the accessory you need.' : 'Enter the component you need.'); return null }
      const label = kind === 'accessory' ? 'Mobile accessory request' : 'Computer part request'
      return buildProductRequestMessage(kind === 'accessory' ? 'accessory' : 'part', {
        'Request': label,
        'Product / component': productFields.name,
        'Brand': productFields.brand,
        'Model / device model': productFields.model,
        ...(kind === 'part' ? { 'Existing PC': productFields.pc } : {}),
        'Budget (LKR)': productFields.budget,
        'Message': productFields.message,
      })
    }
    if (!buildFields.budget.trim() && !buildFields.software.trim()) {
      setError('Add at least a budget or the software/games you need.')
      return null
    }
    return buildProductRequestMessage('build', {
      'Budget (LKR)': buildFields.budget,
      'Intended use': buildFields.purpose,
      'Processor preference': buildFields.cpu,
      'Preferred games or software': buildFields.software,
      'Monitor required': buildFields.monitor,
      'Accessories required': buildFields.accessories,
      'New or used components': buildFields.condition,
      'Additional requirements': buildFields.message,
    })
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    const message = buildMessage()
    if (!message) return
    window.open(waGameLink(message), '_blank', 'noopener,noreferrer')
  }

  const field = 'field min-h-11 py-2 text-sm'
  const label = 'block text-[12px] font-semibold text-slate-body'

  return (
    <section id="request-center" className={`scroll-mt-24 rounded-[24px] border border-line bg-white ${compact ? 'p-4' : 'p-5 sm:p-7'} shadow-sm`}>
      <div className="max-w-2xl">
        <p className="eyebrow">{t('games.requestLabel')}</p>
        <h2 className="mt-1.5 text-xl font-black sm:text-2xl">{t('games.requestCenter')}</h2>
        <p className="mt-1.5 text-sm leading-6 text-slate-body">
          {t('games.requestLead')}
        </p>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {KINDS.map(({ id, Icon }) => {
          const title = t(id === 'game' ? 'games.requestGameType' : id === 'accessory' ? 'games.requestAccessory' : id === 'part' ? 'games.requestPart' : 'games.requestBuild')
          const description = t(id === 'game' ? 'games.requestGameLead' : id === 'accessory' ? 'games.requestAccessoryLead' : id === 'part' ? 'games.requestPartLead' : 'games.requestBuildLead')
          return (
          <button
            key={id}
            type="button"
            aria-pressed={kind === id}
            onClick={() => { setKind(id); setError('') }}
            className={`rounded-2xl border p-3.5 text-left transition ${kind === id ? 'border-emerald-600 bg-emerald-50 shadow-sm' : 'border-line bg-white hover:border-emerald-300 hover:bg-mist/60'}`}
          >
            <span className={`grid h-9 w-9 place-items-center rounded-xl ${kind === id ? 'bg-emerald-600 text-white' : 'bg-mist text-emerald-deep'}`}>
              <Icon size={17} />
            </span>
            <span className="mt-2.5 block text-[13.5px] font-bold leading-5">{title}</span>
            <span className="mt-1 block text-[11.5px] leading-4 text-muted">{description}</span>
          </button>
          )
        })}
      </div>

      <form onSubmit={submit} className="mt-5 rounded-2xl bg-mist/60 p-4">
        {kind === 'game' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <span className={label}>Game title(s) *</span>
              <div className="mt-1 space-y-2">
                {titles.map((title, index) => (
                  <div key={index} className="flex gap-2">
                    <input className={field} value={title} onChange={(event) => patchTitle(index, event.target.value)} placeholder={index === 0 ? 'e.g. Grand Theft Auto V' : 'Another title'} />
                    {titles.length > 1 && (
                      <button type="button" aria-label="Remove title" onClick={() => removeTitle(index)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-muted hover:text-red-600">
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button type="button" className="chip mt-2" onClick={addTitle}><Plus size={13} /> Add another game</button>
            </div>
            <label className={label}>Version / release year
              <input className={`${field} mt-1`} value={gameFields.version} onChange={(event) => setGameFields({ ...gameFields, version: event.target.value })} placeholder="Optional" />
            </label>
            <label className={label}>Device
              <select className={`${field} mt-1`} value={gameFields.device} onChange={(event) => setGameFields({ ...gameFields, device: event.target.value })}>
                <option>PC</option><option>Laptop</option>
              </select>
            </label>
            <label className={label}>Processor
              <input className={`${field} mt-1`} value={gameFields.processor} onChange={(event) => setGameFields({ ...gameFields, processor: event.target.value })} placeholder="Optional" />
            </label>
            <label className={label}>RAM
              <input className={`${field} mt-1`} value={gameFields.ram} onChange={(event) => setGameFields({ ...gameFields, ram: event.target.value })} placeholder="Optional" />
            </label>
            <label className={`${label} sm:col-span-2`}>Graphics card
              <input className={`${field} mt-1`} value={gameFields.graphics} onChange={(event) => setGameFields({ ...gameFields, graphics: event.target.value })} placeholder="Optional" />
            </label>
            <label className={`${label} sm:col-span-2`}>Additional message
              <textarea className="field mt-1 min-h-[80px] text-sm" rows={2} value={gameFields.message} onChange={(event) => setGameFields({ ...gameFields, message: event.target.value })} placeholder="Optional" />
            </label>
          </div>
        )}

        {(kind === 'accessory' || kind === 'part') && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>{kind === 'accessory' ? 'Product name' : 'Component name'} *
              <input className={`${field} mt-1`} required value={productFields.name} onChange={(event) => setProductFields({ ...productFields, name: event.target.value })} placeholder={kind === 'accessory' ? 'e.g. 20,000 mAh power bank' : 'e.g. 1TB NVMe SSD'} />
            </label>
            <label className={label}>Brand
              <input className={`${field} mt-1`} value={productFields.brand} onChange={(event) => setProductFields({ ...productFields, brand: event.target.value })} placeholder="Optional" />
            </label>
            <label className={label}>{kind === 'accessory' ? 'Device model' : 'Model'}
              <input className={`${field} mt-1`} value={productFields.model} onChange={(event) => setProductFields({ ...productFields, model: event.target.value })} placeholder="Optional" />
            </label>
            {kind === 'part' ? (
              <label className={label}>Existing PC details
                <input className={`${field} mt-1`} value={productFields.pc} onChange={(event) => setProductFields({ ...productFields, pc: event.target.value })} placeholder="Optional" />
              </label>
            ) : (
              <label className={label}>Budget (LKR)
                <input className={`${field} mt-1`} inputMode="numeric" value={productFields.budget} onChange={(event) => setProductFields({ ...productFields, budget: event.target.value })} placeholder="Optional" />
              </label>
            )}
            {kind === 'part' && (
              <label className={label}>Budget (LKR)
                <input className={`${field} mt-1`} inputMode="numeric" value={productFields.budget} onChange={(event) => setProductFields({ ...productFields, budget: event.target.value })} placeholder="Optional" />
              </label>
            )}
            <label className={`${label} sm:col-span-2`}>Message
              <textarea className="field mt-1 min-h-[80px] text-sm" rows={2} value={productFields.message} onChange={(event) => setProductFields({ ...productFields, message: event.target.value })} placeholder="Optional" />
            </label>
          </div>
        )}

        {kind === 'build' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>Budget (LKR)
              <input className={`${field} mt-1`} inputMode="numeric" value={buildFields.budget} onChange={(event) => setBuildFields({ ...buildFields, budget: event.target.value })} placeholder="e.g. 150,000" />
            </label>
            <label className={label}>Intended use
              <select className={`${field} mt-1`} value={buildFields.purpose} onChange={(event) => setBuildFields({ ...buildFields, purpose: event.target.value })}>
                {['Gaming', 'Office', 'Editing', 'Study'].map(option => <option key={option}>{option}</option>)}
              </select>
            </label>
            <label className={label}>Processor preference
              <select className={`${field} mt-1`} value={buildFields.cpu} onChange={(event) => setBuildFields({ ...buildFields, cpu: event.target.value })}>
                {['No preference', 'Intel', 'AMD'].map(option => <option key={option}>{option}</option>)}
              </select>
            </label>
            <label className={label}>New or used components
              <select className={`${field} mt-1`} value={buildFields.condition} onChange={(event) => setBuildFields({ ...buildFields, condition: event.target.value })}>
                {['New', 'Used', 'Mixed'].map(option => <option key={option}>{option}</option>)}
              </select>
            </label>
            <label className={`${label} sm:col-span-2`}>Preferred games or software
              <input className={`${field} mt-1`} value={buildFields.software} onChange={(event) => setBuildFields({ ...buildFields, software: event.target.value })} placeholder="e.g. Far Cry 6, Premiere Pro" />
            </label>
            <label className={label}>Monitor required
              <select className={`${field} mt-1`} value={buildFields.monitor} onChange={(event) => setBuildFields({ ...buildFields, monitor: event.target.value })}>
                <option>No</option><option>Yes</option>
              </select>
            </label>
            <label className={label}>Accessories required
              <select className={`${field} mt-1`} value={buildFields.accessories} onChange={(event) => setBuildFields({ ...buildFields, accessories: event.target.value })}>
                <option>No</option><option>Yes — keyboard/mouse</option><option>Yes — full set</option>
              </select>
            </label>
            <label className={`${label} sm:col-span-2`}>Additional requirements
              <textarea className="field mt-1 min-h-[80px] text-sm" rows={2} value={buildFields.message} onChange={(event) => setBuildFields({ ...buildFields, message: event.target.value })} placeholder="Optional" />
            </label>
          </div>
        )}

        {error && <p role="alert" className="mt-3 text-[12.5px] font-semibold text-red-700">{error}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="submit" className="btn btn-whatsapp">
            <Send size={15} /> {t('games.sendWhatsApp')}
          </button>
          <p className="text-[11.5px] text-muted">{t('games.whatsappDraft')}</p>
        </div>
      </form>
    </section>
  )
}
