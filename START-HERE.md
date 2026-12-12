# Bishop Technologies — frontend prototype

The complete public site: bilingual hero, repair page, live job tracker, hardware
store, software studio page, contact, partner panel and legal pages.

**No database. No backend. No Supabase. No API keys. No POS connection.**
Everything runs on seeded content stored in the browser's localStorage, so you
can click through every screen immediately and wire a backend in later.

---

## Run it

```bash
npm install
npm run dev
```

Open the URL it prints (usually http://localhost:5174).

```bash
npm run build     # production build → dist/
npm run preview   # serve the production build locally
```

Requirements: Node 18 or newer.

## Deploy it

`npm run build` produces a plain static site in `dist/`. Upload that folder to
any static host — Cloudflare Pages, Netlify, GitHub Pages, Vercel, or even
`npx serve dist`. There is nothing else to configure; `public/_redirects` and
`public/_headers` are copied in for SPA routing and security headers.

## Sign in to the partner panel

Go to `/admin`:

```
email:    partner@bishoptechnologies.lk
password: bishop2026
```

You can create, edit and delete repairs, products and projects there. Changes
are saved in your browser and appear immediately across the public pages. The
credentials above are placeholders — replace them when you add a real backend.

---

## Where the data lives

All reads and writes go through **one file**: `src/lib/api.ts`.

It exposes about ten plain async functions:

| Function | Used by |
| --- | --- |
| `fetchJobs()` | homepage pulse, store, admin |
| `fetchProducts()` | store |
| `fetchProjects()` | software page, admin |
| `lookupJob(ref)` | job tracker (`/track`) |
| `getSessionEmail()` / `signIn()` / `signOut()` | partner panel |
| `adminListJobs()` / `adminSaveJob()` / `adminDeleteJob()` | partner panel |
| `adminListProducts()` / `adminSaveProduct()` / `adminDeleteProduct()` | partner panel |
| `adminSaveProject()` / `adminDeleteProject()` | partner panel |

**To connect a real backend you only rewrite the bodies of those functions.**
No page, component or route needs to change — they all just await these
functions and render the result.

The seed content they currently return is in `src/lib/demo-data.ts`. The shape
of every record is defined in `src/lib/types.ts` — that is your schema. Match it
and the whole site works unchanged.

## Project layout

```
src/
├── lib/
│   ├── api.ts        ← the entire data layer (swap this out for your backend)
│   ├── demo-data.ts  ← the seeded sample records
│   ├── types.ts      ← Job, Product, Project, Pulse — your schema
│   ├── i18n.tsx      ← every English + Sinhala string, 360 keys each
│   ├── store.tsx     ← app state, routing, language
│   └── format.ts     ← date, price and reference-number helpers
├── components/       ← brand, layout, job timeline, store card, bottom nav
├── pages/            ← home, repair, track, store, software, contact, admin, legal
└── index.css         ← design tokens and the Sinhala type scale
public/
├── brand/            ← logo, favicon, PWA icons, share image
└── hero/             ← the three hero renders
```

## Things you will want to change

1. **Real contact details** — `src/lib/i18n.tsx`, the `site` block near the top:
   WhatsApp number, email, address, opening hours, map link. Currently
   placeholders.
2. **Repair prices** — `src/lib/i18n.tsx`, keys `repair.p2Price` … `repair.p6Price`.
3. **Product photos** — put images in `public/` and set `image_url` on a product
   in the partner panel, or replace the seed data in `demo-data.ts`.
4. **Partner credentials** — `demoCredentials` in `src/lib/api.ts`.

## Editing the bilingual copy

Both languages live in `src/lib/i18n.tsx` as two objects, `en` and `si`, with
identical key sets. Add a key to both or the build will not type-check — that is
deliberate, so you can never ship an English string without its Sinhala pair.

Some copy still mentions a POS connection in the marketing text (for example
"live stock from our shop POS"). That is only wording describing the business —
there is no actual integration, and nothing breaks. Adjust the strings if you
would rather not imply one yet.

## Verified

- `npm run build` — clean, ~500 ms, 2.0 MB output
- `npm run typecheck` — clean
- All nine routes render with no console errors
- Zero outbound network requests — works fully offline
- No horizontal overflow at 390 px in either language
