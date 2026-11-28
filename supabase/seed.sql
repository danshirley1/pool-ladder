-- Local dev seed (runs on `npm run db:reset`). Managed players only, since
-- self-serve rows need an auth user; sign up locally to create one.
insert into public.players (display_name, kind, position) values
  ('Priya Shah', 'managed', 1),
  ('Mo Khan', 'managed', 2),
  ('Jess Cole', 'managed', 3),
  ('Alex Reid', 'managed', 4),
  ('Sam Okafor', 'managed', 5),
  ('Lou Brennan', 'managed', 6);

insert into public.prize_cycles (starts_on) values (current_date);
