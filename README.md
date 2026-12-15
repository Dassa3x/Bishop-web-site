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

Run `npm start` with the configuration in [`.env.example`](.env.example). Set `ADMIN_INITIAL_PASSWORD` to a unique password of at least 14 characters in the hosting provider's secret manager (not in Git); `ADMIN_USERNAME` defaults to `bishop`. The current implementation provisions credentials from environment variables at server startup. Changing that secret changes the login credential and invalidates existing sessions. The Node server serves `dist/` and `/api/` together. Use an HTTPS reverse proxy with `BISHOP_ORIGIN` set to the public HTTPS origin. Set `BISHOP_DB_PATH` to a file on persistent, access-controlled storage and include it in your backup plan. Deploy one database-backed origin so browser requests, staff sessions and public updates reach the same records.

Static hosting alone can serve the frontend asset files. The service tracker, stock controls and sign-in require the Node server. The site keeps the existing catalog and portfolio as initial content. Staff manage stock through the website.

## Tracking

- `/track` has separate software and repair boards, workflow filters, summary counts and tracking-ID lookup. The browser refreshes the boards every 30 seconds while the tab is visible.
- `/admin` requires a configured staff login. Staff can create and edit tickets, move cards between stages, add customer updates, issue access keys, change public visibility, archive records and manage store items.
- Public tracking returns anonymized IDs and workflow data. A private access key unlocks the customer-facing ticket and updates. Customer contact information and internal notes are accessible only in the staff dashboard.
- Demo tickets are opt-in using `BISHOP_DEMO=1`. They use a separate database by default and carry visible demo labels.

`npm test` exercises the API, staff authorization, public and private payloads, workflow edits and restart persistence. `npm run build` type-checks and bundles the site.

## Games in the Store catalog

Games are ordinary products in the existing catalog, with `category: Games`, the existing card layout, WhatsApp actions, and the existing Admin → Store product form. No separate game section, page, banner, card style or subcategory is used. Seed the 20 initial entries using `npm run catalog:games`. The SKU/name-based import is idempotent, backs up an existing SQLite database first, preserves existing product records, and migrates any earlier `kind: game` records into standard products. Cover-source references are listed in `scripts/fixtures/game-cover-attributions.csv`. Seed records remain unpublished until the owner verifies legitimate licensed availability, image reuse rights, and exact-edition PC requirements; then edit details/availability and publish from the standard product editor. All prices are blank/contact-for-price and all availability starts at zero to avoid implying stock.

### Review the catalog in VS Code without changing live data

In PowerShell at the repository root, first stop the current dev server with Ctrl+C. Run `npm run catalog:review` to prepare the separate, git-ignored `data/catalog-review-preview.sqlite`. This takes backups as needed, imports both fixtures idempotently, and enables visibility only in that isolated review copy. Then run:

```powershell
$env:BISHOP_DB_PATH = 'data/catalog-review-preview.sqlite'
$env:BISHOP_DEMO = '0'
$env:BISHOP_CATALOG_REVIEW_PREVIEW = '1'
npm run dev
```

Open `http://localhost:5174`, choose **Store** from the menu, and open the category picker to select **Games**. The review database shows draft accessory prices with pending-review labels and game prices as Contact for Price. This review mode is never for production; the SQLite file is local and not committed to Git.

## Catalog package import and review

The supplied 76-SKU package is stored in `scripts/fixtures/catalog-update-products.json`. With the website database selected through `BISHOP_DB_PATH` (or `.env`), run `npm run catalog:import`. The importer takes a SQLite `VACUUM INTO` backup before any existing database is changed, inserts by SKU, leaves an existing SKU row untouched on repeat runs, and removes only the old deterministic sample product IDs `s1`–`s16` from the previous hardcoded seed. Other existing products remain untouched. Stop the server before running the importer. It does not connect to or depend on the Bishop POS.

New package rows start unpublished. The 61 supplied LKR prices are estimates and are marked draft; 15 null prices are marked contact-for-price. Review each item from `/admin`, enter/confirm its price if needed, approve it, and publish it to make it visible publicly. Draft pricing and the package's internal price-basis/image-research fields are not returned by the public catalog API. For a non-production owner review only, `BISHOP_CATALOG_REVIEW_PREVIEW=1` lets published draft estimates appear with an explicit approval-pending label; never enable this flag in production. Ten exact-model, rights-authorized supplier/manufacturer matches are bundled locally for BT-039–BT-042 and BT-066–BT-071; source pages and match notes are in `scripts/fixtures/catalog-image-attributions.csv`. The other 66 records remain on category placeholders until exact model images are found and approved. The admin image upload accepts JPG/PNG/WebP up to 5 MB; use it to replace/add photos and alt text. The importer attaches newly supplied local image paths to existing SKU rows only when their image is blank. Uploaded photos are stored under `BISHOP_UPLOAD_DIR` (default `data/uploads`) and must be backed up with the database. For production, put both the database and upload directory on persistent storage.

The Tech Store now offers department tabs, category filters, product/name/SKU/detail search, availability filtering, price sorting, stock labels, LKR/contact-for-price cards and product-specific WhatsApp inquiries using the site's existing hotline configuration. Changes are saved server-side and public catalog data is read from the database. For hosting existing databases, back them up before deployment; deploy the API and frontend together, configure persistent upload storage, then run the import once. Do not publish draft prices or unapproved images; verify photos and final price decisions before launch.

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
