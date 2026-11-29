# Hove Park Tavern Ladder

8-ball challenge ladder for Hove Park Tavern. Next.js (App Router) + Supabase (Auth, Postgres, RLS).

Product plan and decisions: [docs/ai-generated/plan.md](docs/ai-generated/plan.md).
UI conventions, tokens and components: [docs/UI.md](docs/UI.md).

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

## QR play flow

Scan a code at the table, pick who you're playing, and they confirm on their phone within 10
minutes (`PROVISIONAL.playInvite.ttlMs`). Confirming creates an ordinary open challenge, so the
game shows on `/matches` and the board and is reported through `/report` as usual. No emails
are queued for these games (both players are standing there).

- `/play` (optionally `?table=3`): sign in / join if needed, then pick a partner. Partners are
  self-serve players you could challenge, or who could challenge you, under the normal rules.
- `/play/invite/<token>`: the inviter's QR and countdown; it updates itself when the partner
  confirms, the invite expires or it's cancelled.
- `/play/confirm/<token>`: what the partner's camera opens. Confirm or decline.
- `/play/print?tables=4`: printable "Scan to play" cards (linked from `/staff`). `/bar` and
  `/welcome` show codes too.

No migration: invites are signed tokens (HMAC keyed from `SUPABASE_SECRET_KEY`), so nothing is
stored until the partner confirms. Cancel/decline is best-effort and in memory (resets on
restart, not shared between servers); if a cancelled invite still gets confirmed, withdraw the
challenge from `/matches`. A `play_invites` table would make it exact (OPEN_QUESTIONS #17).

To try it locally, use two browser windows (one private) signed in as two players near each other
on the ladder: start a game in one, then open the confirm link in the other.

## Staff bootstrap

Staff are the people in `public.staff_members`. There's no sign-up for staff: you add them with
SQL, using the secret key or a database superuser (the table isn't writable from the app).

1. The person logs in once at `/login` so they have an account in `auth.users`.
2. Add them:

   ```sql
   insert into public.staff_members (user_id)
   select id from auth.users where email = 'barstaff@example.com'
   on conflict do nothing;
   ```

3. They reload the site and see the **Staff** link (`/staff`). Anyone else who opens `/staff` gets a 404.

**Super admins** are staff with `role = 'super_admin'` (for user management). There's no UI to
make the first one: add yourself with SQL after logging in once:

```sql
insert into public.staff_members (user_id, role)
select id, 'super_admin' from auth.users where email = 'you@example.com'
on conflict (user_id) do update set role = 'super_admin';
```

After that, roles change only through `public.set_staff_role` (server-side). It refuses to let a
super admin demote themselves or the last super admin, and records each change in
`public.admin_audit`. In production Dan runs the insert above in the Supabase dashboard's **SQL Editor**.

**Locally:** run it with psql against the local stack:

```sh
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  -c "insert into public.staff_members (user_id) select id from auth.users where email = 'you@example.com' on conflict do nothing;"
```

or paste it into Studio's SQL editor (`npm run db:status` shows the Studio URL).

**Production:** paste it into the Supabase dashboard's **SQL Editor** for the project.

**Remove staff:**

```sql
delete from public.staff_members
where user_id = (select id from auth.users where email = 'barstaff@example.com');
```

**Check who's staff:**

```sql
select u.email, s.created_at
from public.staff_members s join auth.users u on u.id = s.user_id
order by s.created_at;
```

A staff member can also be a player. Outside `/staff` they act as a player: they report, confirm
and dispute their own matches like anyone else. Inside `/staff` they act as staff. No rule stops
staff acting on matches they play in.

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
