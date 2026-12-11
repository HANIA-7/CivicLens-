# Manual steps

Only what I could not do for you.

## 1. Apply the database migration (required)

`DATABASE_URL` is not set in `.env.local`, so `scripts/migrate.mjs` could not run. Two options:

- Option A (recommended): add the transaction-pooler `DATABASE_URL` to `.env.local`, then run
  `npm run migrate`. The script skips files already applied.
- Option B: open `supabase/all_migrations.sql` and run it once in the Supabase SQL Editor. It
  creates the extensions, tables, triggers, RLS policies, SQL functions and the private
  `complaint-images` bucket.

Then check that these tables exist: `profiles`, `complaints`, `ai_analyses`, `complaint_history`,
`notifications`, `duplicate_matches`.

Status when I finished: the Supabase project answered `PGRST205` (table `public.profiles` not found),
so the migration is not applied yet. Registration and reporting will not work until it is.

## 2. Promote your admin account

Register normally, then run the SQL in `supabase/seed-admin.md` with your own email in the database.
There is no other way to become an admin; signup always creates a citizen.

## 3. Environment variables

`NEXT_PUBLIC_SITE_URL` is not in `.env.local`. Locally the app falls back to the request origin, so
it works, but set it to `http://localhost:3000` for local runs and
`https://civiclens-topaz-three.vercel.app` on Vercel so auth redirects are stable.

## 4. Gemini model name

`GEMINI_MODEL` is set to `gemini-3.5-flash`. If that name is rejected by the API, the code retries
with `gemini-flash-latest`. I could not make a live Gemini call here, so please check one analysis
in the app. If it falls back, change `GEMINI_MODEL` to a vision-capable Flash model that your key
accepts.

## 5. Before a public launch

- Turn Supabase email confirmation back on.
- Confirm the Supabase Auth Site URL and Redirect URLs still list both the local and production
  URLs.
- Confirm `api.maptiler.com` is allowed for both origins.

## 6. Vercel

No Vercel configuration was changed. Pushing to `main` should auto-deploy.

When I checked, `https://civiclens-topaz-three.vercel.app/api/health` still returned 404 and the page
title was "Create Next App", so the new commit was not live yet. Please check the Vercel deployment
for commit `8455c45`. If the build failed, the local `npm run build` passes, so the usual causes are
a missing environment variable in Vercel or a build setting that points at a subfolder instead of the
repository root. The health route reports only whether each variable is present, never its value.
