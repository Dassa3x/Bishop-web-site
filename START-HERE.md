# Running Bishop Technologies

## Local development

1. Use Node.js 24.12 or later and run `npm ci`.
2. For local-only development, leave `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` unset. Vite uses the legacy SQLite API for the existing tracker and admin tools. Do not use this mode for production customer data.
3. For cloud-mode local testing, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`; Vite mounts the same `/api` handler that Cloudflare Pages uses. Alternatively, use Wrangler Pages dev with `.dev.vars` (see the Cloudflare guide).
4. Run `npm run dev` and open `http://localhost:5174`.
5. Run `npm test`, `npm run typecheck` and `npm run build` before sharing changes.

## Supabase and Cloudflare Pages

1. Confirm the intended Supabase project and apply (or verify) `supabase/migrations/20261215000100_bishop_website.sql` using the Supabase CLI. Phase 1 adds no new database migration; it uses the existing public catalog views, admin RLS policies and tracking RPCs.
2. Disable public Auth signups. Create the administrator in Supabase Auth, then set that user's `profiles.role` to `admin` using the user's actual UUID.
3. Configure Cloudflare Pages with build command `npm run build`, output directory `dist`, repository root as root (to discover `functions/`), and the env vars listed in [docs/CLOUDFLARE_PHASE1.md](docs/CLOUDFLARE_PHASE1.md). Browser `VITE_*` vars are public; never put a service-role key in the frontend or Pages build env.
4. The admin signs in at `/admin`. Product list/create/edit/publish/archive goes through `/api/admin/products` and RLS with the signed-in user's JWT. Other cloud dashboard tables and Storage workflows continue through Supabase Auth/RLS. New tracking codes are shown once at creation; copy and deliver them privately to customers.
5. The optional 76-product review fixture is separate from deployment. Only run `npm run supabase:import:products` after checking the target project and backing up data; set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` privately in a one-shot terminal. Rows remain unpublished and proposed prices unapproved.
6. Preview deployments use whatever Supabase project is configured for Preview. If Preview and Production share a project, all Preview writes are live-shared; use the documented `BT-PREVIEW-TEST-001` SKU and remove it after verification.

No Bishop-technologies Supabase project was available through the connected tooling during this implementation, so no live migration, product write, or deployment was performed. See the Cloudflare Phase 1 guide for migration checks, test steps, cleanup, automated coverage and remaining live-verification items.
