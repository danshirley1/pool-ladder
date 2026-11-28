# Hove Park Tavern Ladder

8-ball challenge ladder for Hove Park Tavern. Next.js (App Router) + Supabase (Auth, Postgres, RLS).

Product plan and decisions: [docs/ai-generated/plan.md](docs/ai-generated/plan.md).

## Prerequisites

- Node 22 (`.nvmrc`)
- Docker running (local Supabase)

The Supabase CLI is a dev dependency, so use `npx supabase …` or the npm scripts.

## First run

```sh
npm install
npm run db:start            # starts local Postgres, Auth, Studio, Mailpit
npx supabase status         # copy the API URL, publishable key and secret key
cp .env.example .env.local  # paste them in
npm run dev                 # http://localhost:3000
```

Local services:

| What                        | URL                    |
| --------------------------- | ---------------------- |
| App                         | http://localhost:3000  |
| Supabase Studio             | http://127.0.0.1:54323 |
| Mailpit (magic-link emails) | http://127.0.0.1:54324 |

## Day to day

| Command                           | Does                                                                                      |
| --------------------------------- | ----------------------------------------------------------------------------------------- |
| `npm run check`                   | lint, typecheck, unit tests, format check                                                 |
| `npm test` / `npm run test:watch` | Vitest                                                                                    |
| `npm run test:db`                 | Integration tests against local Supabase (wipes local data; `db:reset` restores the seed) |
| `npm run db:new <name>`           | new SQL migration in `supabase/migrations`                                                |
| `npm run db:reset`                | rebuild local DB from migrations + `supabase/seed.sql`                                    |
| `npm run db:types`                | regenerate `src/lib/supabase/database.types.ts` (run after every migration)               |
| `npm run db:stop`                 | stop the local stack                                                                      |

## Layout

| Path                   | What                                                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/ladder/`      | Ladder rules as pure functions (challenge, swap, slippery-ladder slips, most-improved baseline). Parameters in `rules.ts`. |
| `src/lib/supabase/`    | Server, admin (secret key) and browser clients + generated types                                                           |
| `src/server/ladder/`   | Write path: join, report, confirm/dispute/void, auto-concede. Positions change only via SQL functions in one transaction.  |
| `src/app/api/cron/`    | Hourly job (auto-concede). Needs `Authorization: Bearer $CRON_SECRET`.                                                     |
| `src/lib/env.ts`       | Env validation (zod)                                                                                                       |
| `supabase/migrations/` | Schema. Clients get read-only RLS; all writes go through the server.                                                       |
| `prototype/`           | Original static flyer, landing pages and localStorage stubs. Print the flyer from `prototype/flyer.html`.                  |

## CI

`.github/workflows/ci.yml` runs lint, typecheck, tests, format check and build, and separately applies all migrations to a fresh database.

_Agent loop smoke test: Claude Code ⇄ Grok Bot handoff verified 2026-11-28._
