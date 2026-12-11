# PROGRESS

Updated: 2026-12-11

## Decisions made alone (no questions could be asked)

- `docs/PROJECT_OVERVIEW.md` does not exist in the repository. The product spec in the task prompt
  was used instead. No FastAPI, Render, separate backend or SQLAlchemy/Alembic was added.
- The repository was empty apart from `.gitignore`, `README.md` and `.env.local`. The app was
  scaffolded at the repository root.
- `DATABASE_URL` and `NEXT_PUBLIC_SITE_URL` were not present in `.env.local`. The migration script
  therefore could not run, so `supabase/all_migrations.sql` was generated for the Supabase SQL
  Editor. See `MANUAL_STEPS.md`.
- Auth redirects use `NEXT_PUBLIC_SITE_URL`, then the request origin (server) or
  `window.location.origin` (browser).
- shadcn/ui conventions are followed with hand-written components (`src/components/ui/*`) rather
  than the CLI, to keep the palette tokens exact and avoid interactive prompts.
- Next.js 16.5.1 is installed, so route protection uses `src/proxy.ts` (the current name for the
  middleware/proxy file).
- The server reads and writes through the secret-key Supabase client after its own guards. RLS
  still protects the browser role, which has no write grants.
- Gemini model names: `GEMINI_MODEL` is used first, then a code fallback of `gemini-flash-latest`
  when the configured name is rejected. The fallback and any model-name change needed are recorded
  in `MANUAL_STEPS.md`.

## Done

- P1 Foundation: Next.js + TypeScript strict + Tailwind v4 theme tokens, fonts (Urbanist,
  Montserrat), security headers, `.env.example`, health route that reports variable presence only.
- P2 Database and auth: full SQL migration (tables, PostGIS, pg_trgm, triggers, RLS, SQL functions,
  private storage bucket), migrate script, cookie sessions with `@supabase/ssr`, proxy route guards,
  server-side role checks from `profiles`.
- P3 Reporting: multipart `POST /api/complaints`, magic-byte image checks, browser resize, manual
  map pin and geolocation, owner list/detail, history, citizen dashboard, profile update.
- P4 AI: server-only Gemini service with response schema, Zod validation, 25 s budget, one retry,
  database-based rate limits, sanitised failures, severity only when not admin-verified.
- P5 Map, duplicates, hotspots: MapLibre map with clustering, filters, hotspot layer, locate me,
  nearby and hotspot APIs, duplicate candidates with score >= 0.4.
- P6 Admin: overview cards, category/status/trend charts, hotspot table, filterable paginated
  report table, detail with status form, severity and priority override, admin map, analytics.
- P7 Docs: `AGENTS.md`, `docs/*`, `README.md`, `supabase/seed-admin.md`, unit tests for priority,
  validators, AI parsing, duplicate scoring, status transitions and role guards.

## Checks run

- `npx tsc --noEmit`: clean.
- `npx eslint .`: clean (0 errors, 0 warnings).
- `npx vitest run`: 43 tests in 4 files, all passing.
- `npx next build`: success. All documented routes exist; the proxy is registered.
- Local dev server on `http://127.0.0.1:3000`: `/api/health` returns `status: ok` with all required
  variables present except `NEXT_PUBLIC_SITE_URL` and `DATABASE_URL` (expected). `/` and `/login`
  return 200. `/dashboard` and `/admin` redirect to `/login?next=...` when signed out.
  `GET /api/complaints` without a session returns 401.
- `.next/static` scan for real-looking secret keys: the only match is the Supabase client library's
  own check for the prefix `sb_secret_`. No key value is present.
- Supabase REST check with the secret key: `public.profiles` does not exist (PGRST205), so the
  migration has not been applied to the project yet. This is why no browser flow could be tested.
- Production at the time of the last check served the old create-next-app page (`/api/health` 404,
  title "Create Next App"). Vercel had not published this commit yet. Re-check after the deploy.

## Untested

- Live database behaviour. No `DATABASE_URL`, so migrations were not applied here. Every route that
  touches Postgres or Storage is unverified at runtime. All SQL functions and RLS policies are
  written but not executed.
- The AI call against Gemini (no runtime key use here). Parsing, timeouts and failure handling are
  unit tested with mocks only.
- The full browser flow (register, report with photo, AI analysis, map, admin status change) was not
  run, because the tables do not exist in the Supabase project yet.
- Whether the Vercel deployment of commit `8455c45` is live. The last check still showed the old
  template page.
- Supabase Auth email delivery and the MapTiler allowed-origin check.

## Known risks

- The SQL uses `ST_ClusterDBSCAN` over Web Mercator, which overestimates distances near the poles.
  Acceptable for Indian latitudes.
- `find_duplicate_candidates` uses `similarity()` on concatenated text; short titles score lower
  than long descriptions on the same topic.
