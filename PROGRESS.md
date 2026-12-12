# PROGRESS

Updated: 2026-12-12

## Decisions made alone (no questions could be asked)

- The whole upgrade is one additive pass on the existing app. No route, table or working part was
  renamed. `main` is the only branch.
- New migrations: `0002_grants.sql` (service_role grants + default privileges) and
  `0003_features.sql` (supports, resolution checks, AI usage log, count functions, indexes).
  `supabase/all_migrations.sql` is regenerated from them.
- Priority scoring stays in TypeScript (`computePriority`) so there is one source of truth. The SQL
  side only supplies the inputs: `nearby_open_count()`, `nearby_open_ids()` and the trigger-maintained
  `supporters_count`. A Node script (`npm run recalc:priority`) refreshes every system-scored report.
  Admin overrides (`priority_source = 'admin'`) are never touched.
- `submitted → resolved` is now an allowed transition, because an admin can confirm a fix from the
  submitted state with after-photo evidence. `rejected → resolved` stays blocked.
- Photo limits: the browser shrinks to a 1600 px longest edge and about 2 MB; the server and the
  storage bucket accept up to 4 MB. All messages read from `src/lib/constants.ts`.
- Status words follow Hania's palette: Reported, Under review, Being fixed, Fixed, Closed. The
  database values did not change.
- The report form keeps text fields in `sessionStorage` (draft, restored once). A processed photo is
  held in component state only, because a File cannot be stored safely in sessionStorage.
- `getSessionUser()` is wrapped in React `cache()` so a layout and its page share one lookup. The
  proxy only refreshes the session and redirects signed-out users; the role always comes from the
  database in the admin layout and in every admin route.
- The installed `@supabase/ssr` flow keeps `getUser()` for page checks. `getClaims()` was not
  switched on because the local JWT verification path is not enabled for this project; guessing it
  would weaken the check. This is a decision, not an oversight.
- `vercel.json` pins functions to `sin1` (Singapore, the Supabase region). The Hobby plan allows one
  region.
- New read endpoints return `no-store` unless the data is public. `/api/home` and the home page
  revalidate every 60 seconds.
- The database could not be migrated from this machine: `DATABASE_URL` is present but the password
  fails (Postgres `28P01`). Read paths fall back to the pre-0003 column set so the live app keeps
  working; the new tables and functions stay unavailable until the SQL is pasted. See
  `MANUAL_STEPS.md`.

## Done

- Group 1: grants migration; two photo buttons (camera + gallery, no `capture` on the gallery
  input), HEIC-aware decode, resize to 1600 px/JPEG under 2 MB, preview, size, remove, processing
  state; one shared limit constant; SQL count queries for citizen and admin numbers; priority
  nearby-count bug fixed (it always passed 0); priority recalculated on create, status change,
  support and AI severity; idempotency key on report creation; skeletons and pending states;
  `cache()` auth lookup; `vercel.json` region.
- 4B design: new palette tokens in `globals.css` (navy, slate, orange, page/card/border/soft fill,
  status colours, pin colours, category tags), Urbanist/Montserrat, 16 px body text, 20 px cards,
  pill buttons at least 48 px tall, "Bigger text" toggle (localStorage, 120%), bottom navigation
  with a large orange Report button, status always shown as word + icon, contrast-checked colours.
- Group 2: shared MapLibre map with Streets/Satellite/Terrain switcher (remembered), navy Night
  style for the home page, fallback to Streets with a notice on 403, re-added sources/layers after
  `setStyle`, `setData` updates, cluster zoom, single-pin popups, hotspot popups with report ids and
  viewer-aware links, "Me too" in popups, locate-me dot with accuracy circle, draggable report pin,
  MapTiler reverse geocoding with a 5 s timeout and an editable address field, debounced filters,
  aborted requests.
- Group 3: `POST /api/ai/prefill` (auth, magic-byte check, 4 MB, Zod response schema, 25 s budget,
  one retry, database-based 10/hour limit, usage row, image not stored); the report form calls it
  once per photo, never overwrites typed fields, labels the text "AI suggested. Please check and
  edit.", offers Try again, and never blocks submit.
- Group 4: priority queue (default on `/admin/complaints`) with score, severity, status, supporters
  and "why" chips from `priority_breakdown`; Me too API (own report, closed report, duplicate click
  treated as success), +3 points each capped at 15; nearby similar reports in the report wizard;
  progress stepper with history timestamps, compact on cards, Rejected as its own terminal state.
- Group 5: after-photo upload to `resolution/{id}/…`, two-image Gemini check with Zod, `ai_status
  failed` still saves the photo, "AI suggestion (not verified)", admin decision stored separately,
  history note, normal status form records "no after-photo evidence", before/after slider with
  keyboard support, citizen sees the after photo only after an admin confirms.
- Group 6: public home feed (`/api/home`) with counters and anonymous rounded pins (no ids, titles,
  photos, names or addresses), navy map, highest-priority open card or a clearly labelled example,
  animated counters that respect reduced motion; home, dashboards, reports, profile, auth and admin
  pages rebuilt in the new style; charts lazy-loaded; phone bottom navigation.

## Checks run

- `npx tsc --noEmit`: clean.
- `npx eslint .`: clean.
- `npx vitest run`: 85 tests in 10 files, all passing (priority with supporters, schemas for prefill
  and resolution, Gemini retry/fallback with a mocked SDK, support rules, status transitions,
  analytics mapping, public home whitelist and rounding, popup link rules, priority chips).
- `npx next build`: success. All routes listed, including the new support, similar, prefill,
  resolution-check, resolution-decision and home routes.
- `scripts/check-db.mjs` against the real project: `civic_hotspots()` (old signature) exists, but
  `supporters_count`, `complaint_supports`, `resolution_checks`, `ai_requests`,
  `public_complaint_stats()`, `complaint_stats()` and `nearby_open_count()` are missing. So 0002 and
  0003 are not applied.
- `npm run migrate`: fails with "password authentication failed for user postgres" (28P01). The
  configured `DATABASE_URL` is not usable from here.
- Local dev server on `127.0.0.1:3000`: `/` 200, `/login` 200, `/report` 307 to login, `/api/health`
  `status: ok` with all required variables present, `/api/home` 200 with 2 real pins and real
  counters (fallback count queries, because 0003 is missing).
- Playwright Chromium at 390 × 844 and 1366 × 768 for `/`, `/login`, `/register`, locally and on
  the live site: no sideways scroll at either width, correct headline on each page, no console
  errors on the live run. Screenshots are in the git-ignored `screenshots/` folder and were reviewed.
  The live home page shows the navy map, the Streets/Satellite/Terrain switcher, the MapTiler credit
  and the labelled legend. Headless Chromium did not paint the tiles or canvas pins, so pin drawing,
  popups and the style switch were not judged visually.
- Live site after the deploy of `3022447`: home headline "See it. Snap it. Get it fixed.",
  `/api/health` `status: ok`, `/api/home` 200 with 2 real pins and a real highest-priority open
  report, `/login` 200, `/dashboard` and `/admin` 307 to `/login?next=...` while signed out.
- An expired session in the browser now redirects to `/login?next=<current page>` on a 401.

## Untested

- Every new table and function at runtime: supports, resolution checks, AI usage limits, priority
  v2, the SQL count functions. The SQL is written and reviewed but never executed.
- Registration, report submission, AI prefill, analysis, admin decisions and the before/after slider
  in a browser. No temporary accounts were created because the new tables do not exist.
- Map canvas contents: tiles and pins did not paint in headless Chromium. The map shell, credit,
  switcher and legend were seen; pin positions, popup contents, hotspot clicks and the 403 fallback
  were not seen in a browser.
- Everything behind the login: no temporary accounts were created, so the dashboards, report
  wizard, photo assist, Me too, priority queue, after-photo check and slider were not clicked
  through. Their logic is covered by unit tests and the pages compile and build.
- The live site after this deploy.

## Known risks

- Until `supabase/all_migrations.sql` is run, reads fall back to the old columns and the new features
  answer with a clear error. Run the SQL to enable them.
- `civic_hotspots` now returns `complaint_ids`; the old function stays until 0003 runs, so hotspot
  popups have no links before the migration.
- `ST_ClusterDBSCAN` over Web Mercator overestimates distances near the poles. Acceptable for India.
