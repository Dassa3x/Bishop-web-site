/* Renders the software page to a standalone HTML file for review inspection. */
const g = globalThis as unknown as Record<string, unknown>
const fakeWindow = {
  location: { pathname: '/software', search: '', href: 'http://localhost/software' },
  history: { pushState: () => {}, replaceState: () => {} },
  addEventListener: () => {}, removeEventListener: () => {}, scrollTo: () => {},
  setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
  matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  navigator: { language: 'en' },
}
g.window = fakeWindow
g.document = {
  documentElement: { lang: 'en', style: {} },
  body: { style: {} },
  addEventListener: () => {}, removeEventListener: () => {},
  visibilityState: 'visible',
}
const mem = new Map<string, string>()
g.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
}
try { Object.defineProperty(g, 'navigator', { value: { language: 'en' }, configurable: true }) } catch { }
g.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }
g.confirm = () => true
import React from 'react'

async function main() {
  const { renderToString } = await import('react-dom/server')
  const { AppProvider } = await import('../src/lib/store')
  const software = (await import('../src/pages/software')).default
  const html = renderToString(React.createElement(AppProvider, null, React.createElement(software)))
  const fs = await import('node:fs')
  fs.writeFileSync('/tmp/forge/software-page.html', html)
  console.log('dumped', html.length, 'chars')
}
void main()
