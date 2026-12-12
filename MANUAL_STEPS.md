# Manual steps

Only what I could not do for you. Everything else is done in the repository, the database and the
live site.

## 1. Fix two Vercel environment values (the live site needs this first)

On Vercel → Settings → Environment Variables → Production:

- `NEXT_PUBLIC_SUPABASE_URL` must be the Supabase project URL (`https://<project-ref>.supabase.co`).
  Right now it points at `https://civiclens-topaz-three.vercel.app`, so login and every data call on
  the live site hit the deployment instead of Supabase.
- `NEXT_PUBLIC_SITE_URL` is missing. Set it to `https://civiclens-topaz-three.vercel.app`.

Then redeploy and open `/api/health`. It must say `"status":"ok"`, `"database":"ok"` and
`"supabaseHost"` must be the Supabase project host. The health check now reports `degraded` with a
`problem` line when the URL points at the deployment. Nothing in the repository needs to change.

## 2. Rotate the two test passwords before a public launch

The two test accounts were used for the browser tests. Their passwords are in the git-ignored
`.secrets/e2e-accounts.json` on this machine only, and they were never written to Git, logs, docs or
screenshots. Change both passwords in Supabase → Authentication → Users, then update that local file
or delete it.

## 3. Turn email confirmation back on

Signup currently confirms emails automatically (a project setting) so tests could run. Before launch,
turn **Confirm email** on in Supabase → Authentication → Providers → Email, and check one real signup
email.

## 4. Gemini model

`GEMINI_MODEL` still says `gemini-3.5-flash`. That model exists, but its free-tier quota returned 429
during this run. The code now falls back to `gemini-3.5-flash-lite`, then `gemini-3-flash-preview`,
then `gemini-2.5-flash`; a real request succeeded on the first fallback. If you have paid quota, set
`GEMINI_MODEL=gemini-3.5-flash-lite` on Vercel and locally to skip the first failing call. Check one
photo assist and one after-photo check after any model change.

## 5. Vercel runtime

- The functions stay pinned to `sin1` in `vercel.json`.
- After each push, `/api/health` must say `status: ok` and the home page must show the navy map.

## 6. MapTiler

Keep `http://localhost:3000`, `http://127.0.0.1:3001` (the production build used for tests) and the
live URL allowed for the key, with the Geocoding API enabled. A 403 shows a clear notice and falls
back to Streets.

## 7. Database

`npm run migrate` now works and applied `0001`-`0004` to the tracked table. `npm run check:db` and
`npm run audit:db` report the live schema. Keep using the transaction pooler `DATABASE_URL`; do not
paste it anywhere public.

## 8. What the tests left behind

Nothing. Five `[TEST]` reports (and one seeded rejected `[TEST]` report) were deleted with their
storage images, and their history/notifications/checks cascaded. One Me too row, 19 `ai_requests` rows
from the test accounts and one temporary probe user were removed. See PROGRESS.md for the final
counts.
