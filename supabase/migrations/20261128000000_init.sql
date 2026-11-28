-- Hove Park Tavern 8-ball ladder: initial schema.
-- Ladder rules live in src/lib/ladder (pure TS, unit tested). The database
-- stores state and enforces invariants; writes go through the server with the
-- secret key, so client roles get read-only policies.

create type public.player_kind as enum ('self', 'managed');
create type public.match_rules as enum ('epa', 'international');
create type public.match_status as enum ('pending', 'confirmed', 'conceded', 'disputed', 'void');
create type public.challenge_status as enum ('open', 'played', 'forfeited', 'withdrawn');
create type public.ladder_event_reason as enum ('join', 'match', 'forfeit', 'slip', 'staff_edit');
create type public.notification_kind as enum (
  'result_confirm_request',
  'result_confirm_reminder',
  'result_auto_conceded',
  'challenge_received',
  'challenge_reminder',
  'challenge_forfeited',
  'slip_warning',
  'slipped'
);

-- Bar staff / admins. Membership is granted by an admin with the secret key.
create table public.staff_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (length(trim(display_name)) between 1 and 60),
  kind public.player_kind not null,
  -- Required for self-serve; null for managed (staff act for them).
  user_id uuid unique references auth.users (id) on delete set null,
  position integer not null check (position >= 1),
  last_match_at timestamptz,
  last_slipped_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint players_kind_user check ((kind = 'self') = (user_id is not null)),
  -- Deferred so a swap can update both rows inside one transaction.
  constraint players_position_unique unique (position) deferrable initially deferred
);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references public.players (id),
  opponent_id uuid not null references public.players (id),
  status public.challenge_status not null default 'open',
  issued_at timestamptz not null default now(),
  play_by timestamptz not null,
  closed_at timestamptz,
  constraint challenges_distinct_players check (challenger_id <> opponent_id)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid references public.challenges (id),
  challenger_id uuid not null references public.players (id),
  opponent_id uuid not null references public.players (id),
  winner_id uuid not null references public.players (id),
  challenger_frames smallint not null check (challenger_frames >= 0),
  opponent_frames smallint not null check (opponent_frames >= 0),
  rules public.match_rules not null,
  status public.match_status not null default 'pending',
  played_at timestamptz not null,
  reported_by_user uuid references auth.users (id),
  reported_by_staff boolean not null default false,
  confirm_by timestamptz not null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint matches_distinct_players check (challenger_id <> opponent_id),
  constraint matches_winner_is_player check (winner_id in (challenger_id, opponent_id))
);

-- Append-only audit of every position change.
create table public.ladder_events (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players (id),
  from_position integer,
  to_position integer not null,
  reason public.ladder_event_reason not null,
  match_id uuid references public.matches (id),
  challenge_id uuid references public.challenges (id),
  created_at timestamptz not null default now()
);

-- Nightly snapshot; feeds "most improved" baselines.
create table public.position_snapshots (
  snapshot_date date not null,
  player_id uuid not null references public.players (id),
  position integer not null,
  primary key (snapshot_date, player_id)
);

create table public.prize_cycles (
  id uuid primary key default gen_random_uuid(),
  starts_on date not null,
  ends_on date,
  constraint prize_cycles_order check (ends_on is null or ends_on > starts_on)
);

-- Outbox for emails/reminders. A scheduled function sends rows where
-- send_after <= now() and sent_at is null.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id),
  kind public.notification_kind not null,
  match_id uuid references public.matches (id),
  challenge_id uuid references public.challenges (id),
  payload jsonb not null default '{}'::jsonb,
  send_after timestamptz not null default now(),
  sent_at timestamptz,
  attempts smallint not null default 0,
  last_error text,
  created_at timestamptz not null default now()
);

create index matches_pending_confirm_by on public.matches (confirm_by) where status = 'pending';
create index challenges_open_play_by on public.challenges (play_by) where status = 'open';
create index notifications_due on public.notifications (send_after) where sent_at is null;
create index ladder_events_player on public.ladder_events (player_id, created_at desc);

-- One open challenge per pair at a time.
create unique index challenges_one_open_per_pair
  on public.challenges (least(challenger_id, opponent_id), greatest(challenger_id, opponent_id))
  where status = 'open';

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff_members where user_id = auth.uid());
$$;

-- RLS: the board and results are public. All writes go through the server.
alter table public.staff_members enable row level security;
alter table public.players enable row level security;
alter table public.challenges enable row level security;
alter table public.matches enable row level security;
alter table public.ladder_events enable row level security;
alter table public.position_snapshots enable row level security;
alter table public.prize_cycles enable row level security;
alter table public.notifications enable row level security;

create policy "board is public" on public.players for select to anon, authenticated using (true);
create policy "challenges are public" on public.challenges for select to anon, authenticated using (true);
create policy "results are public" on public.matches for select to anon, authenticated using (true);
create policy "history is public" on public.ladder_events for select to anon, authenticated using (true);
create policy "snapshots are public" on public.position_snapshots for select to anon, authenticated using (true);
create policy "cycles are public" on public.prize_cycles for select to anon, authenticated using (true);
create policy "staff see own membership" on public.staff_members for select to authenticated using (user_id = auth.uid());
-- notifications: no client access.
