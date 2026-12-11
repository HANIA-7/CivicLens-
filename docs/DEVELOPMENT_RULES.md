# Development rules

The full working agreement is in `AGENTS.md`. This page is the short version.

1. Route handlers only parse, validate, guard and delegate. Business logic belongs in
   `src/server/services/`.
2. Every route input is validated with Zod from `src/validators/`. The same schemas serve the
   client and the server.
3. Never trust the client for a role. Read it from `profiles` on the server.
4. Writes to reports, history, analyses and duplicate matches go through the server. The browser
   role has no grants for them.
5. Secrets stay in `server-only` modules. Never print, log or commit `.env*` files except
   `.env.example`.
6. Never fabricate data, statistics or AI output. If a dependency fails, say so in the UI.
7. Keep the API envelope and the documented status codes.
8. Use only the palette tokens in `src/app/globals.css`. Do not add raw colours.
9. Every page needs a loading state, an empty state and an error state.
10. Mobile first. Check a narrow screen before a wide one.
11. Before a commit: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Fix the
    cause, never the check.
12. Update `PROGRESS.md` in the same commit as the change.
