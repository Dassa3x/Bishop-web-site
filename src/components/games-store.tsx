import { useMemo, useState } from 'react'
import { Gamepad2, Search, X, MessageCircle, HardDrive, Cpu } from 'lucide-react'
import { useApp } from '../lib/store'
import type { Game } from '../lib/types'
import { waLink, WhatsAppIcon } from './brand'

const requirementLines = (text: string) => text.split(/\n|[,;](?!\s*\d)/).map(line => line.trim()).filter(Boolean)

function GameDetails({ game, close }: { game: Game; close: () => void }) {
  return <div className="fixed inset-0 z-[80] grid place-items-center bg-[#06110f]/75 p-3 backdrop-blur-sm" onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
    <section role="dialog" aria-modal="true" aria-labelledby="game-details-title" className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-white/10 bg-[#101a19] text-white shadow-2xl">
      <button type="button" onClick={close} aria-label="Close details" className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/50 hover:bg-black"><X /></button>
      {game.image_url && <img src={game.image_url} alt={game.imageAlt || game.name} className="h-56 w-full object-cover sm:h-72" />}
      <div className="space-y-6 p-5 sm:p-8"><div><p className="text-xs font-bold tracking-[.28em] text-lime-300">PC GAME DETAILS</p><h2 id="game-details-title" className="mt-2 text-3xl font-black sm:text-4xl">{game.name}</h2><p className="mt-3 whitespace-pre-line leading-relaxed text-white/70">{game.description || 'Contact us for game details.'}</p></div>
        <div className="grid gap-4 sm:grid-cols-2"><Requirement title="Minimum PC Requirements" text={game.minimumRequirements} /><Requirement title="Recommended PC Requirements" text={game.recommendedRequirements} /></div>
        <div className="rounded-2xl border border-lime-300/20 bg-lime-300/5 p-4"><h3 className="font-bold">Installation service</h3><p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-white/70">{game.installationInfo || 'Ask us about legitimate installation support and availability.'}</p></div>
        <a className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25d366] px-5 py-3 font-bold text-[#07110b] transition hover:-translate-y-0.5 hover:bg-[#44e47e] sm:w-auto" href={waLink(`Hi Bishop Technologies, I’d like details about ${game.name}${game.priceLKR == null ? '' : ` (LKR ${game.priceLKR.toLocaleString('en-LK')})`}.`)} target="_blank" rel="noreferrer"><WhatsAppIcon size={18} /> WhatsApp Inquiry</a>
      </div>
    </section>
  </div>
}
function Requirement({ title, text }: { title: string; text: string }) { const lines = requirementLines(text); return <section className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><div className="flex items-center gap-2 text-lime-300"><Cpu size={17}/><h3 className="font-bold text-white">{title}</h3></div>{lines.length ? <ul className="mt-3 space-y-2 text-sm text-white/70">{lines.map((line,i)=><li key={i} className="before:mr-2 before:text-lime-300 before:content-['•']">{line}</li>)}</ul> : <p className="mt-3 text-sm text-white/50">Contact us for requirements.</p>}</section> }

export function GamesStore() {
  const { games } = useApp(); const [search, setSearch] = useState(''); const [selected, setSelected] = useState<Game | null>(null)
  const results = useMemo(() => games.filter(g => g.name.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name)), [games,search])
  return <section id="pc-games" className="relative isolate overflow-hidden bg-[#091311] py-14 text-white sm:py-20">
    <div className="pointer-events-none absolute inset-0 -z-10 opacity-40" style={{backgroundImage:'radial-gradient(ellipse at 78% 5%, #315938 0%, transparent 38%), linear-gradient(115deg, transparent 65%, rgba(170,255,95,.08))'}} />
    <div className="wrap"><div className="flex flex-col justify-between gap-6 md:flex-row md:items-end"><div><p className="flex items-center gap-2 text-xs font-extrabold tracking-[.3em] text-lime-300"><Gamepad2 size={16}/> BISHOP TECHNOLOGIES · GAMING</p><h2 className="mt-3 text-4xl font-black tracking-[-.05em] sm:text-6xl">PC GAMES</h2><p className="mt-2 max-w-xl text-sm leading-relaxed text-white/60">Discover PC games and ask our team about legitimate installation support.</p></div><label className="flex h-12 w-full items-center gap-3 rounded-xl border border-white/15 bg-white/[.06] px-4 md:max-w-sm"><Search size={18} className="shrink-0 text-lime-300"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search games by name" aria-label="Search games by name" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/45"/></label></div>
      <div className="mt-9 flex items-center justify-between border-b border-white/10 pb-3"><h3 className="text-lg font-bold">All Games</h3><span className="text-sm text-white/50">{results.length} {results.length===1?'game':'games'}</span></div>
      {results.length ? <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{results.map(game=><article key={game.id} className="group overflow-hidden rounded-2xl border border-white/10 bg-[#121e1b] transition duration-300 hover:-translate-y-1 hover:border-lime-300/40 hover:shadow-[0_20px_55px_rgba(0,0,0,.35)]">
        <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-[#1d332a] via-[#17221e] to-[#060b0a]">{game.image_url ? <img src={game.image_url} alt={game.imageAlt||game.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105"/> : <div className="grid h-full place-items-center text-lime-300/70"><Gamepad2 size={58}/></div>}<span className="absolute left-3 top-3 rounded-full border border-lime-200/20 bg-black/55 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-lime-200">PC GAME</span></div>
        <div className="flex min-h-[205px] flex-col p-4"><h4 className="line-clamp-2 text-xl font-extrabold">{game.name}</h4><div className="mt-2 flex items-center gap-1.5 text-xs text-white/55"><HardDrive size={14}/>{game.size || 'Size not listed'}</div><p className="mt-4 text-lg font-black text-lime-300">{game.priceLKR == null ? 'Contact for Price' : <>LKR {game.priceLKR.toLocaleString('en-LK')}</>}</p><div className="mt-auto grid grid-cols-2 gap-2 pt-4"><button type="button" onClick={()=>setSelected(game)} className="rounded-lg border border-white/15 px-3 py-2.5 text-xs font-bold transition hover:border-lime-300/60 hover:bg-white/5">View Details</button><a href={waLink(`Hi Bishop Technologies, please share price and availability for ${game.name}.`)} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#25d366] px-2 py-2.5 text-xs font-extrabold text-[#07110b] transition hover:bg-[#44e47e]"><WhatsAppIcon size={15}/>Inquiry</a></div></div>
      </article>)}</div> : <div className="mt-7 rounded-2xl border border-dashed border-white/15 py-12 text-center text-sm text-white/55">{games.length ? 'No games match that search.' : 'New games will appear here soon.'}</div>}
    </div>{selected && <GameDetails game={selected} close={()=>setSelected(null)}/>}
  </section>
}
