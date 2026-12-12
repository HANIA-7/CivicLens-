# AGENTS.md — rules for this repository

CivicLens is an AI-powered civic issue reporting platform for Indian cities. This file is the
working agreement for any agent or developer who changes the code.

## Product rules

- CivicLens is independent. Never claim that reports reach municipal authorities, and never invent
  a government integration.
- Never seed fake complaints, users or statistics. Every number comes from real rows.
- AI output is a suggestion. Always label it "AI suggestion (not verified)". Admin decisions are
  separate.
- Similar nearby reports are flagged as possible duplicates. They are never merged automatically.

## Stack (fixed)

- Next.js App Router at the repository root, TypeScript strict, Tailwind CSS, shadcn-style UI
  components, lucide-react.
- Supabase for Auth, Postgres + PostGIS + pg_trgm, and Storage. Use `@supabase/supabase-js` and
  `@supabase/ssr`.
- Gemini through `@google/genai`, server side only.
- MapLibre GL JS with MapTiler vector tiles.
- Recharts, React Hook Form, Zod.
- No FastAPI, no separate backend, no SQLAlchemy or Alembic.

## Architecture

- Route handlers live in `src/app/api/**/route.ts` and do only: parse input, validate with Zod,
  guard authentication and role, call a service, return a response.
- Business logic lives in `src/server/services/`. No business logic in route handlers, no database
  queries inside React components.
- Shared Zod schemas live in `src/validators/` and are used by client and server.
- The browser calls the app through `src/services/api-client.ts` (timeouts, typed errors).

## Security

- RLS is on for every table. The browser role has no insert, update or delete on complaints,
  history, analyses or duplicate matches. All writes go through the server.
- Read the role from the `profiles` table on the server. Never trust the client for a role.
- `SUPABASE_SECRET_KEY` and `GEMINI_API_KEY` may only be imported from modules that import
  `"server-only"`.
- Never open, print, log or commit any `.env*` file except `.env.example`. Never write a secret into
  code, docs, logs or commits. Run `git status` before each commit.
- Every signed-in person can read any report whose status is not `rejected`. The server returns a
  whitelist DTO (`src/server/services/report-view.ts`): never `user_id`, name, email, admin remarks,
  verify notes or the priority breakdown. Only the owner and admins get those extras.
- A rejected report returns 404 to everybody except its owner and admins.
- Public map data exposes only id, title, category, status, severity, lat, lng and created_at. The
  public home feed exposes no id, title, photo, name or address.
- Signed image URLs last about one hour and are created on the server for signed-in viewers.
- Navigation lives in `src/lib/navigation.ts` only. Never add a second list to a layout.
- No `dangerouslySetInnerHTML`.

## Reliability

- If Gemini fails, the complaint still exists. If the upload fails, no row is created. If the
  database fails, say so honestly.
- Never fabricate or default an AI result. Show "AI analysis unavailable" with a retry action.
- Keep the API envelope: success `{ data, meta? }`, failure `{ error: { code, message, details? } }`.
- Paginate with `page` and `pageSize` (maximum 50).

## Style

- Palette only from `src/app/globals.css` tokens: page `#F4F7FF`, secondary `#EAF1FF`, sidebar/navy
  `#172B55`, primary blue `#315FEA`, indigo `#7789F5`, ink `#17264B`, success `#27AE83`, warning
  `#F2AA45`, error `#E65365`. Main actions are navy pills; secondary buttons are white with a blue
  outline. Badge text on tints uses the darker word colours.
- Fonts: Urbanist for headings, Montserrat for body.
- Mobile first. Every page needs loading, empty and error states. No dead links or buttons.
- Glass effect only on the landing and auth pages.

## Checks before a commit

`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Fix the cause of a failure; never
disable a check or add `ts-ignore`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
