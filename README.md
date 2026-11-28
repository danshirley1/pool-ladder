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

## Testing on your phone

Dev only. Your phone and Mac must be on the same Wi-Fi.

1. Restart local Supabase with your Mac's Wi-Fi address, so login links in emails point somewhere
   the phone can reach (`npm run dev:lan` prints these commands with your address filled in):

   ```sh
   npx supabase stop
   SUPABASE_API_EXTERNAL_URL=http://<LAN IP>:54321 \
   SUPABASE_AUTH_SITE_URL=http://<LAN IP>:3000 npx supabase start
   ```

   Your Mac's address: `ipconfig getifaddr en0`. Don't use `supabase db reset`: the local
   database is shared with pool-ladder-flyer. Plain `npx supabase start` puts the links back to
   127.0.0.1 afterwards.

2. Stop any running `npm run dev`, then run `npm run dev:lan`. It serves on all interfaces and
   prints the phone URLs.
3. On the phone, open `http://<LAN IP>:3000`.
4. Log in with any email, then open `http://<LAN IP>:54324` (Mailpit) on the phone and tap the
   link in the newest "Your sign-in link" email.

If the phone can't connect, check the Mac's firewall allows incoming connections for Node.

## QR play flow

Scan a code at the table, pick who you're playing, and they confirm on their phone within 10
minutes (`PROVISIONAL.playInvite.ttlMs`). Confirming creates an ordinary open challenge, so the
game shows on `/challenges` and the board and is reported through `/report` as usual. No emails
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
challenge from `/challenges`. A `play_invites` table would make it exact (OPEN_QUESTIONS #17).

QR images need the `qrcode` package (OPEN_QUESTIONS #12): `npm install qrcode && npm install -D
@types/qrcode`, then switch `src/components/qr-code.tsx` to render the SVG. Until then the QR
panels show the link as text.

To try it: run `npm run dev:lan` (see "Testing on your phone"), then use two phones (or a phone
and a private browser window) signed in as two players near each other on the ladder.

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
