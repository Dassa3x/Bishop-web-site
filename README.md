# Bishop Technologies website

A bilingual React and Vite site for repairs, custom software, and the hardware catalog. The public service tracker and staff dashboard share a Node.js API and a persistent SQLite database.

## Local development

Use Node.js 24.12 or later.

```sh
npm ci
npm run dev
```

Vite runs the API on the same origin as the frontend. Open `http://localhost:5174/track` for the public board. See [START-HERE.md](START-HERE.md) for staff access and demo configuration.

## Production

```sh
npm ci
npm test
npm run build
npm start
```

Run `npm start` with the configuration in [`.env.example`](.env.example). The Node server serves `dist/` and `/api/` together. Use an HTTPS reverse proxy with `BISHOP_ORIGIN` set to the public HTTPS origin. Set `BISHOP_DB_PATH` to a file on persistent, access-controlled storage and include it in your backup plan. Deploy one database-backed origin so browser requests, staff sessions and public updates reach the same records.

Static hosting alone can serve the frontend asset files. The service tracker, stock controls and sign-in require the Node server. The site keeps the existing catalog and portfolio as initial content. Staff manage stock through the website.

## Tracking

- `/track` has separate software and repair boards, workflow filters, summary counts and tracking-ID lookup. The browser refreshes the boards every 30 seconds while the tab is visible.
- `/admin` requires a configured staff login. Staff can create and edit tickets, move cards between stages, add customer updates, issue access keys, change public visibility, archive records and manage store items.
- Public tracking returns anonymized IDs and workflow data. A private access key unlocks the customer-facing ticket and updates. Customer contact information and internal notes are accessible only in the staff dashboard.
- Demo tickets are opt-in using `BISHOP_DEMO=1`. They use a separate database by default and carry visible demo labels.

`npm test` exercises the API, staff authorization, public and private payloads, workflow edits and restart persistence. `npm run build` type-checks and bundles the site.

## Design system

Colours are lifted straight from the Bishop Technologies emblem and defined as
Tailwind v4 tokens in `src/index.css`:

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#13221F` | headings, primary buttons, active nav |
| `ink-soft` | `#1E2926` | dark surfaces |
| `emerald-deep` | `#1B5E4B` | links, tech accents |
| `emerald-bright` | `#10B981` | circuit lines, live dots, progress |
| `mint` | `#E7F6EF` | success chips, WhatsApp secondary buttons |
| `paper` / `mist` | `#FFFFFF` / `#F4F6F6` | surfaces |

Motifs: a low-opacity circuit-trace texture (`.circuit`, `.circuit-light`)
drawn from the logo, and an isometric-laptop mark in `public/brand/`.

Motion is intentional and short: a 440 ms page transition, 700 ms scroll
reveals, 300 ms control transitions, all with `cubic-bezier(.22,1,.36,1)`.
`prefers-reduced-motion` disables everything.

## Homepage order

1. Hero headline + the **service picker** — "What do you need today?" with four tiles (PC repair, buy hardware, website, POS/software). Selecting a tile swaps the contextual primary CTA; the `services[]` array in `pages/home.tsx` is the single source of truth for tiles, icons and destinations.
2. Four-service overview strip linking to each destination page.
3. Live workshop pulse and queue preview.
4. Featured store picks, why-Bishop, process, WhatsApp banner.
