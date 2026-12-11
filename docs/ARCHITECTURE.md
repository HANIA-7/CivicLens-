# Architecture

CivicLens is one Next.js application. There is no separate backend service.

```
Browser (React client components)
  │  fetch, cookies (Supabase session)
  ▼
src/app/api/**/route.ts        Zod parse → auth/role guard → service → response envelope
  │
  ▼
src/server/services/*.ts       business logic, Supabase calls, Gemini, scoring
  │
  ├── src/server/supabase-admin.ts   secret key, bypasses RLS, server only
  ├── src/server/supabase-server.ts  cookie session for auth.getUser()
  └── @google/genai                 server only, structured JSON output
  ▼
Supabase: Postgres + PostGIS, Auth, Storage (private bucket)
```

## Layers

| Layer | Path | Rule |
| --- | --- | --- |
| Pages | `src/app/**/page.tsx` | Server components. Call services or the API client. No SQL. |
| Route handlers | `src/app/api/**/route.ts` | Parse, validate, guard, call a service, return the envelope. |
| Services | `src/server/services/` | All business logic and data access. |
| Validators | `src/validators/` | Zod schemas shared by client and server. |
| Client API | `src/services/api-client.ts` | Timeouts, typed errors, no business logic. |
| UI | `src/components/` | Presentation only. No database access. |

## Request protection

1. `src/proxy.ts` refreshes the Supabase session for protected page routes and redirects signed-out
   users to `/login`. `/admin/*` also checks the role from `profiles`.
2. Every route handler calls `requireUser()` or `requireAdmin()`, which verifies the session with
   `supabase.auth.getUser()` and loads the role from the `profiles` table.
3. Services call `assertOwnerOrAdmin` before returning or changing a report.
4. RLS is on for every table, and the browser role has no write grants on reports, history,
   analyses or duplicate matches.

## Reporting flow

1. The browser resizes the photo (longest edge 1600 px, under 2 MB) and sends one multipart request.
2. `POST /api/complaints` validates the form, checks magic bytes (JPEG/PNG/WebP, max 4 MB), applies
   the per-user hourly limit, uploads to `complaint-images/{user_id}/{complaint_id}/{random}.{ext}`,
   then calls `create_complaint(...)` which inserts the row and the first history row atomically.
3. If the database step fails, the uploaded object is removed and no row exists.
4. The detail page starts the AI analysis and the duplicate check separately. Either can fail
   without losing the report.

## AI analysis

`src/server/services/ai.ts` loads the image from Storage, calls Gemini with a response schema and
a 25-second budget, allows one retry for 429/5xx, and validates the JSON with Zod. A failure is
stored as a sanitised `failed` row and shown as "AI analysis unavailable" with a retry action.
Severity is written as `ai_suggested` only when an admin has not verified it.

## Priority

`src/server/services/priority.ts` is a pure function: severity (0–50) + nearby similar reports
(5 each, max 20) + recency (up to 10, fading over 7 days) + category risk (3–10), capped at 100.
High priority means 60 or more. Admin overrides are stored with `priority_source = 'admin'`.

## Map

MapLibre GL JS with MapTiler `streets-v2`. The map component is client-only (`next/dynamic`,
`ssr:false`). Reports are one clustered GeoJSON source with category colours. Hotspots are a
separate circle layer. If tiles fail, the page keeps a list of the same complaints.
