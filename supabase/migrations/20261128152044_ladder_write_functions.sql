-- Atomic ladder writes. Rules are computed in TS (src/lib/ladder); these
-- functions apply the resulting moves in one transaction, after checking the
-- board has not changed since it was read ("stale_board" => caller retries).
-- Server-only: execute is granted to service_role alone.

create or replace function public._apply_moves(
  p_moves jsonb,
  p_reason public.ladder_event_reason,
  p_match_id uuid,
  p_challenge_id uuid
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  m jsonb;
  cur integer;
begin
  for m in select * from jsonb_array_elements(coalesce(p_moves, '[]'::jsonb)) loop
    select position into cur
      from public.players
      where id = (m ->> 'playerId')::uuid
      for update;
    if cur is distinct from (m ->> 'from')::integer then
      raise exception 'stale_board';
    end if;
    update public.players set position = (m ->> 'to')::integer where id = (m ->> 'playerId')::uuid;
    insert into public.ladder_events (player_id, from_position, to_position, reason, match_id, challenge_id)
      values ((m ->> 'playerId')::uuid, cur, (m ->> 'to')::integer, p_reason, p_match_id, p_challenge_id);
  end loop;
end;
$$;

-- Serialise all position changes.
create or replace function public._lock_ladder()
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtext('hpt_ladder'));
$$;

create or replace function public.join_ladder(
  p_display_name text,
  p_kind public.player_kind,
  p_user_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  pos integer;
begin
  perform public._lock_ladder();
  select coalesce(max(position), 0) + 1 into pos from public.players;
  insert into public.players (display_name, kind, user_id, position)
    values (p_display_name, p_kind, p_user_id, pos)
    returning id into new_id;
  insert into public.ladder_events (player_id, from_position, to_position, reason)
    values (new_id, null, pos, 'join');
  return new_id;
end;
$$;

-- Close a pending/disputed match. For confirmed/conceded, applies p_moves
-- (computed against the current board) and records activity.
create or replace function public.resolve_match(
  p_match_id uuid,
  p_status public.match_status,
  p_moves jsonb default '[]'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mt public.matches%rowtype;
begin
  if p_status not in ('confirmed', 'conceded', 'void') then
    raise exception 'invalid_status';
  end if;
  perform public._lock_ladder();
  select * into mt from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'match_not_found';
  end if;
  if mt.status not in ('pending', 'disputed') then
    raise exception 'match_not_open';
  end if;

  update public.matches set status = p_status, resolved_at = now() where id = p_match_id;

  if p_status in ('confirmed', 'conceded') then
    perform public._apply_moves(p_moves, 'match', p_match_id, mt.challenge_id);
    update public.players
      set last_match_at = greatest(coalesce(last_match_at, mt.played_at), mt.played_at)
      where id in (mt.challenger_id, mt.opponent_id);
    update public.challenges
      set status = 'played', closed_at = now()
      where id = mt.challenge_id and status = 'open';
  end if;

  delete from public.notifications where match_id = p_match_id and sent_at is null;
end;
$$;

-- Generic moves (staff edits, later: slips and forfeits).
create or replace function public.apply_ladder_moves(
  p_moves jsonb,
  p_reason public.ladder_event_reason
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._lock_ladder();
  perform public._apply_moves(p_moves, p_reason, null, null);
end;
$$;

revoke execute on function public._apply_moves(jsonb, public.ladder_event_reason, uuid, uuid) from public, anon, authenticated;
revoke execute on function public._lock_ladder() from public, anon, authenticated;
revoke execute on function public.join_ladder(text, public.player_kind, uuid) from public, anon, authenticated;
revoke execute on function public.resolve_match(uuid, public.match_status, jsonb) from public, anon, authenticated;
revoke execute on function public.apply_ladder_moves(jsonb, public.ladder_event_reason) from public, anon, authenticated;
grant execute on function public.join_ladder(text, public.player_kind, uuid) to service_role;
grant execute on function public.resolve_match(uuid, public.match_status, jsonb) to service_role;
grant execute on function public.apply_ladder_moves(jsonb, public.ladder_event_reason) to service_role;
