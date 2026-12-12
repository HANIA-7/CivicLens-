# Manual steps

Only what I could not do for you.

## 1. Paste the new SQL (required for the new features)

The `DATABASE_URL` in `.env.local` is present but its password is rejected
(`password authentication failed for user "postgres"`), so `npm run migrate` cannot run from here.
`scripts/check-db.mjs` confirms that the project still has the old schema.

Do this once:

1. Open the Supabase project → **SQL Editor** → **New query**.
2. Open `supabase/all_migrations.sql` in this repository, copy all of it, paste it, and **Run**.
   Every statement is additive or `create or replace`; existing reports are kept.
3. Run `npm run check:db` and confirm it prints `Database is ready.`

What this adds: service_role grants and default privileges, `complaint_supports`,
`resolution_checks`, `ai_requests`, `complaints.supporters_count`, `complaints.severity_rank`,
indexes, RLS policies, and the functions `nearby_open_count`, `nearby_open_ids`,
`public_complaint_stats`, `complaint_stats`, plus the updated `civic_hotspots` that returns
`complaint_ids`.

Until this is done, the app still reads and writes reports, but Me too, after-photo checks,
priority v2 and the admin statistics answer with a clear error instead of wrong numbers.

## 2. Fix the database password (if you want scripted migrations)

Replace `DATABASE_URL` in `.env.local` (and in Vercel, if used) with the **transaction pooler** string
from Supabase → Project Settings → Database → Connection string → URI. Then `npm run migrate` works
for future files.

## 3. Refresh existing priorities once

After the SQL is applied, sign in as an admin or run:

```bash
npm run recalc:priority
```

It updates only `priority_source = 'system'` reports. Admin overrides are left alone.

## 4. Promote your admin account

If you have not done it yet, register normally and run the SQL in `supabase/seed-admin.md` with your
own email. Signup always creates a citizen; there is no other way to become an admin.

## 5. MapTiler styles

The map uses `streets-v2`, `hybrid`, `outdoor-v2` and `streets-v2-dark`. If a style returns 403, the
app shows a notice and falls back to Streets. Check that `api.maptiler.com` is allowed for
`http://localhost:3000` and `https://civiclens-topaz-three.vercel.app`, and that your MapTiler key
has the Geocoding API enabled (used for the address field).

## 6. Gemini

`GEMINI_MODEL` is `gemini-3.5-flash`. If that name is rejected, the code retries with
`gemini-flash-latest`. Check one photo assist and one after-photo check in the app. Both use the
free tier sparingly.

## 7. Vercel

- `vercel.json` now pins functions to `sin1` (Singapore), next to the database. Hobby plan allows one
  region.
- `NEXT_PUBLIC_SITE_URL` is still not set locally; set it to `http://localhost:3000` locally and to
  `https://civiclens-topaz-three.vercel.app` on Vercel so auth redirects are stable.
- After this push, confirm the deployment went live: `/api/health` must return `status: ok`, and the
  home page must show "See it. Snap it." with the navy map.

## 8. Before a public launch

- Turn Supabase email confirmation back on.
- Confirm the Auth Site URL and Redirect URLs list both the local and production URLs.
- Delete any temporary test accounts, complaints or images you created by hand.
