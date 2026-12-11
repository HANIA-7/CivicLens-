# Setup guide

## Requirements

- Node.js 20 or newer
- A Supabase project (Postgres + PostGIS, Auth, Storage)
- A MapTiler API key
- A Google Gemini API key

## 1. Install

```bash
npm install
cp .env.example .env.local
```

## 2. Environment variables

| Name | Where | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | browser | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser | Publishable key, safe in the browser |
| `SUPABASE_SECRET_KEY` | server | Bypasses RLS. Never expose it. |
| `DATABASE_URL` | scripts | Transaction-pooler URL, used only by `scripts/migrate.mjs` |
| `GEMINI_API_KEY` | server | Google AI Studio key |
| `GEMINI_MODEL` | server | Vision-capable Flash model |
| `NEXT_PUBLIC_MAPTILER_API_KEY` | browser | Map style key |
| `NEXT_PUBLIC_SITE_URL` | browser/server | Used to build auth redirects |

## 3. Database

```bash
npm run migrate
```

If `DATABASE_URL` is missing or the connection fails, run `supabase/all_migrations.sql` in the
Supabase SQL Editor instead. Then confirm the six tables exist.

## 4. Admin account

Register in the app, then run the SQL in `supabase/seed-admin.md` with your email.

## 5. Run

```bash
npm run dev     # http://localhost:3000
npm run build
npm start
```

## 6. Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## 7. Deploy

Vercel auto-deploys every push to `main`. Set the same variables in the Vercel project. Keep
`SUPABASE_SECRET_KEY` and `GEMINI_API_KEY` server-side only (no `NEXT_PUBLIC_` prefix).
