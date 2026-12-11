# CivicLens

AI-powered civic issue reporting and intelligence platform for Indian cities. Citizens report
potholes, garbage, streetlights, waterlogging, public infrastructure and water supply problems with
a photo, a description and a location. A Gemini vision model describes what it sees and suggests a
category and severity. Reports appear on an interactive map, and admins review them, change status
and priority, and read real statistics and civic hotspots.

CivicLens is independent. Reports stay inside CivicLens and are reviewed by its own admins. It is
not connected to any municipal or government system.

## Stack

Next.js (App Router, TypeScript strict) · Tailwind CSS · shadcn-style UI · Supabase (Auth, Postgres
with PostGIS and pg_trgm, Storage) · Gemini via `@google/genai` (server only) · MapLibre GL JS with
MapTiler · Recharts · React Hook Form · Zod.

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run migrate              # or run supabase/all_migrations.sql in the SQL Editor
npm run dev                  # http://localhost:3000
```

Promote your admin account with the SQL in `supabase/seed-admin.md`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local dev server on port 3000 |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript, no emit |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |
| `npm run migrate` | Apply SQL migrations with `DATABASE_URL` |

## Documentation

- `docs/ARCHITECTURE.md` — layers, request flow, reporting and AI flow
- `docs/DATABASE_SCHEMA.md` — tables, constraints, functions, RLS
- `docs/API_DOCUMENTATION.md` — every endpoint
- `docs/SETUP_GUIDE.md` — environment and first run
- `docs/DEVELOPMENT_RULES.md` — short rules
- `AGENTS.md` — full working agreement
- `PROGRESS.md` — what is done, untested or broken
- `MANUAL_STEPS.md` — what a human must still do
