# Hove Park Tavern 8-Ball Ladder

Last updated: 2026-11-28

Open-ended EPA / International 8-ball ladder at Hove Park Tavern. Building the full production app now (Next.js + Supabase); see the repo [README](../../README.md). The original static pages are in [`prototype/`](../../prototype/). Shared copy lives in [`prototype/config.js`](../../prototype/config.js).

## Files

| File                                                     | Role                                                  |
| -------------------------------------------------------- | ----------------------------------------------------- |
| [`index.html`](../../prototype/index.html)               | Welcome / landing page (QR destination)               |
| [`how-it-works.html`](../../prototype/how-it-works.html) | Rules, prizes, join — flyer content as a site view    |
| [`board.html`](../../prototype/board.html)               | Stubbed leaderboard (seed + confirmed/conceded swaps) |
| [`scores.html`](../../prototype/scores.html)             | All results; staff can stub-edit frames/status        |
| [`enter-score.html`](../../prototype/enter-score.html)   | Stubbed score entry + 7-day confirm/concede           |
| [`stub-data.js`](../../prototype/stub-data.js)           | Fake players and localStorage matches                 |
| [`flyer.html`](../../prototype/flyer.html)               | A4 print poster                                       |
| [`config.js`](../../prototype/config.js)                 | Shared copy, prizes, QR URL                           |

Print the flyer: open `prototype/flyer.html` in Chrome → Print → **A4** → **Background graphics on** → margins **None**.

## Locked design

- Layout: classic championship poster
- Theme: Championship Felt (deep green baize, gold, chalk white)
- Hero: brass tube ladder (rails, riveted rungs, feet) + 8-ball
- Footer QR is SVG from `SITE.qrUrl`
- Optional official EPA logo: drop `epa-logo.svg` next to the HTML files

## Current copy

- Venue: Hove Park Tavern
- When: any time — players organise the match
- Entry: free to join
- Rules: EPA or International, decided on the day
- Open-ended: no finish date; prizes awarded each prize cycle (cycle to be confirmed)
- How it works: get on the board → challenge up (max three places) → agree rules/frames → winner moves
- Prizes each prize cycle: top of the ladder, most improved, heroic fail (most played and lost)
- Join: ask at the bar
- Welcome page: original invite copy (not a repeat of the flyer steps)

## Still to fill

- Real **QR / site URL** in `config.js` (`qrUrl` is still `https://example.com/`)
- What a **prize cycle** is (month / quarter / other)
- Hosting / custom domain (user will do infra)
- Official EPA logo file, if wanted
- Live ladder board / name signup backend (in progress)
- Exact slippery-ladder numbers (placeholders in `src/lib/ladder/rules.ts`)

## Decisions (2026-11-28)

- **Production app, built in full.** Both account types (self-serve and managed) stay.
- **Reminders:** unconfirmed results and open challenges send reminder notifications before the deadline. Auto-concede at 7 days stays.
- **Slippery ladder** (stops dodging and camping at the top):
  - A challenged player must play within the response window or **forfeit**; the challenger takes the spot.
  - **Inactivity slip on a gradient:** after a grace period with no resolved match, the player drops places, then again every period. The higher you are, the further you drop (#1 drops the most; the foot can't drop). Warning notification before each slip.
  - **No rematch gap.** Players can play each other again straight away.
- **Most improved:** measured from a baseline that is the **best position held in the lookback window before the cycle starts** (or the start position if better), so dropping on purpose before a cycle doesn't help.
- **Accepted risks, no rule changes:** heroic fail can be gamed by throwing matches; two mates can farm matches against each other. No cap per opponent.

Placeholder numbers, to confirm (all in [`src/lib/ladder/rules.ts`](../../src/lib/ladder/rules.ts)):

| Setting                   | Default                               |
| ------------------------- | ------------------------------------- |
| Challenge response window | 7 days                                |
| Challenge reminders       | days 3, 6                             |
| Result confirm reminders  | days 2, 5, 6                          |
| Inactivity grace          | 14 days                               |
| Slip repeat period        | 7 days                                |
| Max slip (#1)             | 3 places, tapering to 1 near the foot |
| Slip warning              | 3 days before                         |
| Most-improved lookback    | 28 days                               |

## Accounts

Two tracks. One person, one ladder row.

### Self-serve (default)

- **Email is mandatory** and unique — one signup per person
- They log in (magic link via Supabase / Better Auth)
- They submit their own match results
- Submitting a result emails the opponent: confirm or dispute
- **Reminders** before the deadline (default days 2, 5 and 6) so silence is rare
- **7 days** with no reply → result is **conceded** (accepted) and the ladder moves

### Managed (no email)

- Bar/admin creates the row with a **display name only**
- No login, no inbox
- **Staff enter and edit their results**
- Paper board still works: staff type the name in after they write it down
- Optional later: attach an email and convert to self-serve (claim)

### Who confirms what

| Reporter   | Opponent   | What happens                                                                                                                                                                                                                    |
| ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Self-serve | Self-serve | Email to opponent. 7 days to confirm or it concedes.                                                                                                                                                                            |
| Self-serve | Managed    | No opponent inbox. Staff confirm (or staff enter the result in the first place).                                                                                                                                                |
| Managed    | anyone     | Only staff can file the result. If the opponent is self-serve, they still get the 7-day confirm email.                                                                                                                          |
| Staff      | either     | Staff-entered results can apply immediately (bar already saw the match) or still ping a self-serve opponent — decide at build time. Default: **staff apply immediately**; self-serve vs self-serve always uses the email clock. |

Libraries: **Resend** or Supabase Auth emails for the confirm/concede message. A cron (Supabase scheduled function, or a tiny worker) closes matches older than 7 days.

Do not write a mailer or a job runner from scratch.

## Auth libraries — do not write auth

| Option                                                     | Use when                                                                               | Skip when                                                                               |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **[Supabase Auth](https://supabase.com/docs/guides/auth)** | You want Auth + Postgres + RLS + realtime in one place. Best default for this pub app. | You already have a strong opinion about owning Postgres elsewhere.                      |
| **[Better Auth](https://www.better-auth.com/)**            | Next.js + your own Postgres (Neon/Railway). TypeScript-native, no per-MAU bill.        | You want hosted UI components and zero auth UI work.                                    |
| **[Clerk](https://clerk.com/)**                            | You want polished `<SignIn />` this weekend.                                           | Overkill for a pub ladder; managed (no-email) rows still need your own `players` table. |
| Auth.js / NextAuth                                         | Legacy only.                                                                           | Starting fresh in 2026.                                                                 |

**Recommendation: Supabase Auth** (or Better Auth + Neon if you refuse a BaaS).

Needed roles, not a custom session stack:

- `self` — email login, report results, confirm opponent reports
- `managed` — name only, no login; staff act for them
- `staff` — create managed players, enter/confirm results, convert managed → self if they later give an email

Magic link is enough for self-serve. Unique `email` on self-serve users.

## Leaderboard / ladder — do not buy a tournament SaaS

This is a **challenge ladder** (position + “challenge up to 3”), not Elo and not a bracket.

| Option                                                      | Verdict                                                                                                                     |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Challonge / Challonge Connect**                           | Brackets, Swiss, seasons. Wrong shape for an open-ended house ladder. Embeds look like a tournament site. Skip as the core. |
| **EloRate, S-Pool, random GitHub league apps**              | Pool-themed but Elo/analytics products, tiny/unmaintained, or the wrong ranking model. Do not fork.                         |
| **[bracketeer](https://github.com/maxgfr/bracketeer)**      | Has a `ladder` shape + Elo/Glicko. Brand-new, unused. Too early to bet the pub on.                                          |
| **[openskill](https://www.npmjs.com/package/openskill)**    | Fine **later** as a secondary “form” rating. Not needed for v1 position board.                                              |
| **[RatingKit](https://github.com/EloquentWorks/RatingKit)** | Laravel Elo/Glicko package. Wrong stack unless you go PHP.                                                                  |
| **Your own `position` column + match rows**                 | Correct. The rules are three lines of SQL/TS.                                                                               |

**Recommendation: no ranking engine for v1.**

Tables (sketch):

- `players` — `id`, `display_name`, `position`, `kind` (`self` \| `managed`), `user_id` nullable (required when `self`), unique email on the auth user
- `challenges` — challenger, opponent, `play_by`, status (`open` \| `played` \| `forfeited` \| `withdrawn`)
- `matches` — challenger, opponent, winner, frames, `rules` (`epa` \| `international`), `status` (`pending` \| `confirmed` \| `conceded` \| `disputed`), `reported_by`, `confirm_by` (played_at + 7 days), played_at
- `prize_cycles` — start/end once you confirm length

Ladder positions change only when a match becomes `confirmed` or `conceded`.

Prize queries are aggregates, not a library:

- Top of ladder → `position = 1` at cycle end (snapshot `positions` nightly)
- Most improved → `baseline - end_position`, where baseline = best position in the lookback window before cycle start (or start position if better)
- Heroic fail → `count(*)` where lost, plus games played

UI libraries (use these, do not write a grid):

- **[TanStack Table](https://tanstack.com/table)** + **[TanStack Query](https://tanstack.com/query)** for the live board
- Supabase **Realtime** (or a 15s poll) for a bar TV / tablet
- Optional later: Recharts for movement

## Suggested stack when you make the repo

1. Next.js (or Vite + a thin API) on whatever you already host
2. **Supabase** — Auth, Postgres, RLS, Realtime
3. Drizzle or the Supabase client
4. Zod for match payloads
5. TanStack Table/Query for the board
6. Keep the current static pages as marketing; app routes for `/board`, `/account`, `/bar`
7. Email confirm/concede: Resend (or Supabase mail) + a weekly/hourly scheduled function

Do **not** build: password hashing, session cookies, Challonge sync, Elo, or a custom “league engine”.

## Out of scope (for now)

- Instagram / square cut
- Colour or layout variants
- Hosting, DNS, HTTPS (you will do this)
