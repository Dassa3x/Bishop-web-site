# Running Bishop Technologies

## Local development

1. Use Node.js 24.12 or later and run `npm ci`.
2. For local-only development, leave `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` unset. Vite uses the legacy SQLite API for the existing tracker and admin tools. Do not use this mode for production customer data.
3. Run `npm run dev` and open `http://localhost:5174`.
4. Run `npm test` and `npm run build` before sharing changes.

## Supabase / production

1. Create or connect a Supabase project. Apply `supabase/migrations/20261215000100_bishop_website.sql` using the Supabase CLI.
2. Disable public Auth signups. Create the administrator in Supabase Auth, then set that user's `profiles.role` to `admin` using the user's actual UUID.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in local `.env` or Vercel project environment variables. Never place a service-role key in the frontend.
4. The admin signs in at `/admin` with that Supabase account. The cloud dashboard manages catalog data, categories, games, repair jobs, software projects, warranties, imports/exports, settings and Storage files. New tracking codes are shown once at creation; copy and deliver them privately to customers.
5. Import the 76-product review fixture only after checking your project and backing up data: set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` privately in a one-shot terminal, then run `npm run supabase:import:products`. Rows remain unpublished, estimated prices remain proposals, and only the ten assets with owner-permission notes are uploaded.
6. Deploy the Vite app to Vercel using `vercel.json`; configure the two `VITE_` values before building. Production deliberately refuses to fall back to SQLite if Supabase configuration is missing.

The current Arena Supabase connection has no visible project, so no cloud migration or fixture import has been run yet. Check `README.md` for remaining image-rights/manual review requirements and verification status.
