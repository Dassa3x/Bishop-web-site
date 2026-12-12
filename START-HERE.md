# Running Bishop Technologies

1. Use Node.js 24.12 or later and run `npm ci`.
2. Copy `.env.example` to `.env` and set a staff email and a unique password of at least 14 characters. The server keeps staff sign-in disabled until these values are configured.
3. Run `npm run dev` and open `http://localhost:5174`. Use `/admin` to sign in, then choose Repair Tracking or Software Projects.
4. Create a ticket. Save the generated tracking ID and private access key, then share them with the customer through a private channel. Staff can replace an access key from the ticket editor.
5. Use the status selector to move a ticket with the keyboard or on a touch screen. On desktop, you can also drag cards between columns.

Staff who previously created tickets in the same browser and site origin can use **Import previous tickets**. The import leaves records unpublished and preserves old notes as staff-only notes. Issue a fresh customer access key from the ticket editor when the record is ready.

For a local preview with examples, set `BISHOP_DEMO=1` before starting the server. The sample labels and database are distinct from live mode. Omit the setting when operating with real customer records.

Run `npm test` and `npm run build` before deploying. Run `npm start` for the compiled website and API, with the database on persistent storage and the site behind HTTPS. See [README.md](README.md) for deployment details.

The business address, hotline and map are maintained in `src/lib/i18n.tsx`. Workflow stages, categories and priorities are maintained in `src/lib/tracking-model.ts`.
