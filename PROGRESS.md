# PROGRESS

Updated: 2026-12-12 (second upgrade pass)

## Baseline before this pass

Row counts before any change: complaints 16, profiles 4, complaint_history 16, ai_analyses 4,
ai_requests 1, notifications 0, complaint_supports 0, resolution_checks 0, duplicate_matches 0.
Migrations 0002 and 0003 had been applied by hand and were not in the tracking table.

## Decisions made alone (no questions could be asked)

- One navigation list (`src/lib/navigation.ts`) feeds the sidebar, the phone drawer and the bottom
  bar. Role visibility is data in that list, never a separate list per layout. This is why Analytics
  disappeared on laptops before: three different lists existed.
- Every signed-in person can read any non-rejected report. The server returns a whitelist DTO
  (`src/server/services/report-view.ts`); the raw row, user id, name, email, remarks, verify notes and
  priority breakdown never leave the server. Rejected reports return 404 to everybody except their
  owner and admins.
- RLS was not loosened. Browsers still cannot read the `complaints` table directly; all reads and
  writes go through the server clients.
- Community lists, search and the map use the same signed image URL helper in batches.
- Dashboard values, previous-period values and sparklines come from one SQL function
  `dashboard_stats(p_user_id, p_days)`. A delta is hidden when the previous period is 0.
- `submitted → resolved` stays allowed only for an admin after-photo decision or the status form.
- The old `reportLink` "reporter only" rule is gone. Admins get the admin link, every signed-in
  person gets `/complaints/{id}`, and the anonymous home map still has no links at all.
- Gemini fallbacks are now `gemini-3.5-flash-lite`, `gemini-3-flash-preview` and `gemini-2.5-flash`.
  The configured model (`gemini-3.5-flash`) exists but its free quota was exhausted (429) during this
  run; the fallback model answered a real prefill request with 200.
- Migrations 0001-0003 are now idempotent (search_path with `extensions` for every PostGIS type and
  function, `drop function if exists` before the replaced `civic_hotspots`, the
  `counts.category_count` fix carried into 0001). 0004 adds the dashboard function, search indexes and
  revokes on trigger functions. `npm run migrate` now applies all four on this database and records
  them in `_civiclens_migrations`.

## Done and tested

- Analytics: one shared nav config with Analytics for both roles. A unit test fails if the sidebar,
  bottom bar and drawer cannot reach every item. Citizen `/analytics` is a real read-only page built
  from `complaint_stats`.
- Report visibility: `/complaints/[id]` works for any signed-in person, shows the photo, description,
  category, tracker, urgency, address, small map, date, supporters, the labelled AI suggestion and the
  before/after slider only after an admin confirmation. Me too works there; owners see their priority
  reasons and history notes. 8 unit tests cover the DTO and the rejected-report rule.
- Community Reports page with photo cards, category/status filters, search, sort (newest, most
  supported, highest priority) and pagination. Cards open `/complaints/[id]`.
- Map and hotspot popups link every pin to `/complaints/[id]` (admins to the admin view). The old
  "Only the reporter can open details" text is removed and the link-rule test is updated.
- The report form shows the sharing notice on the photo and place steps.
- Header search opens `/community?q=...`; the bell lists real notifications with an unread badge,
  mark-one and mark-all read. Notifications are written by the SQL status function and by the
  after-photo decision (including "still not fixed").
- Settings page: account email (read only), profile link, Bigger text toggle, sign out. No fake
  switches.
- Dashboard: welcome banner, four SQL-backed cards with counted-up numbers, real deltas and
  sparklines, City Overview map with real pins and legend, Recent Reports, Report Trends bars and the
  "Be the change!" card. The period dropdown changes the query (7/30/90 days). Admin dashboard uses the
  same shell, banner and cards for the whole city.
- A real database audit with anon, citizen and admin clients: 17 checks, all pass. Public home and map
  payloads contain no private field.
- Browser tests (Playwright, production build on localhost, WebGL on): login as both accounts, all
  pages at 390, 768 and 1366 with no sideways scrolling and no console errors; report created through
  the wizard with a real photo and geolocation; Me too added and removed; header search; admin status
  change, after-photo check, confirm decision; citizen before/after slider; notification bell with 2
  unread; priority override; rejected report 404 for another user; oversized photo message; denied
  geolocation message; admin area blocked for a citizen; map tiles and pins painted with Satellite
  style; admin analytics charts (3).
- AI: a fresh temporary user's photo-assist request returned 200 from the fallback model with a correct
  "not a civic issue" answer. The temporary user was deleted. Mocked unit tests cover retries and
  model fallbacks.
- `tsc`, `eslint`, `vitest` (105 tests in 13 files) and `next build` are green.

## Live blocker (outside the repository)

The Vercel Production environment has the wrong Supabase URL. `/api/health` on the live site reports
`supabaseHost: civiclens-topaz-three.vercel.app` and `NEXT_PUBLIC_SITE_URL: false`, so every
Supabase call made by the deployment goes back to the deployment itself (login posts to
`/auth/v1/token` and gets the 404 page), and `/api/home` and `/api/map/complaints` return 500. The
same build and the same database work locally in a production server, so the code is fine; the two
Vercel values are not. I cannot change Vercel settings from here (the CLI is logged out and I must
not read `.env.local`). Set `NEXT_PUBLIC_SUPABASE_URL` to the Supabase project URL and
`NEXT_PUBLIC_SITE_URL` to `https://civiclens-topaz-three.vercel.app`, then redeploy: `/api/health`
must say `status: ok`, `database: ok` with the project host. The health check now fails loudly instead
of reporting `ok` in this state (commit `e6d534d`).

## Untested or not verified

- Hotspot popup clicks could not be reproduced reliably in headless Chromium (canvas cluster hit
  targets); the cluster bubble and star rendering were seen in screenshots, and the popup code is the
  same path as pin popups.
- The admin "Not resolved" after-photo path was not clicked in a browser; the notification and history
  code is unit-reviewed only.
- Email confirmation and real confirmation emails are still off (project setting); nothing to test.
- The live Vercel site could not be exercised as a signed-in user because of the Supabase URL value
  described above. Live checks were limited to `/api/health`, `/`, `/login` and the failing API
  responses that proved the misconfiguration. Everything below this line was tested on the local
  production server, which uses the same Supabase project and data.
- Gemini free-tier quota for the configured model was exhausted (429). One fallback call worked; a
  second live call in the same hour hit our own 10/hour prefill limit, which is the intended limit.

## Data removed after the tests

- 5 complaints titled `[TEST]`: titles beginning with `[TEST]` and their storage images
  (`complaint-images/{uid}/{id}/...` and `resolution/...`), 1 seeded rejected `[TEST]` report,
  cascading history/support/check/notification rows.
- 1 Me too support row, 19 `ai_requests` usage rows and 0 orphan checks created by the two test
  accounts today. The baseline had 1 `ai_requests` row from earlier manual use; the time filter
  removed it together with the test rows. No complaint, profile or history row belonging to the owner
  was modified.
- 1 temporary probe user (created and deleted with the secret key).

Final counts: complaints 16, profiles 4, complaint_history 16, ai_analyses 4, notifications 0,
complaint_supports 0, resolution_checks 0, duplicate_matches 0. These match the baseline except
`ai_requests` (now 0) and the tracking table (4 rows).

## Known risks

- The `.secrets/e2e-accounts.json` file holds the two test passwords on this machine only and is
  git-ignored. Rotate both passwords before a public launch.
- MapLibre pins are canvas layers, so DOM-based tests cannot count them; the screenshots are the proof.
- A production `next start` was used for browser tests because the local dev server did not hydrate in
  this environment (WebSocket HMR handshake failed). The production build hydrates normally, as the
  live site did before this pass.
