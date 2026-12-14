import { Code2, Home, Menu as MenuIcon, Search, ShoppingBag, Wrench } from 'lucide-react'
import { useApp } from '../lib/store'

const tabs = [
  { key: 'home', path: '/', labelKey: 'nav.home', icon: Home },
  { key: 'software', path: '/software', labelKey: 'nav.software', icon: Code2 },
  { key: 'track', path: '/track', labelKey: 'nav.track', icon: Search },
  { key: 'store', path: '/store', labelKey: 'nav.store', icon: ShoppingBag },
  { key: 'repair', path: '/repair', labelKey: 'nav.repair', icon: Wrench },
] as const

/** Thumb-zone navigation for phones. Hidden on tablets and up. */
export function BottomNav() {
  const { route, navigate, t, setMenuOpen, menuOpen } = useApp()
  if (route.name === 'admin') return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line/90 glass pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="mx-auto flex max-w-[520px] items-stretch px-2 py-1">
        <nav className="grid min-w-0 flex-[5] grid-cols-[repeat(5,minmax(min-content,1fr))]" aria-label="Quick navigation">
          {tabs.map((tab) => {
            const active = (route.name === 'home' && tab.path === '/') || (tab.path !== '/' && route.name === tab.path.slice(1))
            const Icon = tab.icon
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => navigate(tab.path)}
                aria-current={active ? 'page' : undefined}
                className="relative flex min-w-0 flex-col items-center gap-1 rounded-xl py-2.5 transition-colors active:bg-mist/80"
              >
                <span
                  className={`absolute inset-x-3 top-0 h-[2.5px] rounded-full bg-emerald-bright transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    active ? 'scale-x-100' : 'scale-x-0'
                  }`}
                  aria-hidden="true"
                />
                <Icon
                  size={20}
                  strokeWidth={active ? 2.4 : 1.9}
                  className={active ? 'text-ink' : 'text-muted'}
                />
                <span
                  className={`max-w-full px-0.5 text-center text-[10px] leading-tight ${active ? 'text-ink' : 'text-muted'}`}
                  style={{ fontWeight: active ? 650 : 550 }}
                >
                  {t(tab.labelKey)}
                </span>
              </button>
            )
          })}
        </nav>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-expanded={menuOpen}
          className="relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl py-2.5 transition-colors active:bg-mist/80"
        >
          <MenuIcon size={20} strokeWidth={1.9} className="text-muted" />
          <span className="text-[10px] leading-none text-muted" style={{ fontWeight: 550 }}>
            {t('nav.menu')}
          </span>
        </button>
      </div>
    </div>
  )
}
