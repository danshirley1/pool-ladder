-- Staff void or adjust a settled (confirmed/conceded) result.
--
-- resolve_match only closes pending/disputed matches. This revises a settled one in a single
-- transaction under the ladder lock:
--   1. Only the most recent settled result may be revised (later results were applied on top of
--      it, so reversing it alone would corrupt the board).
--   2. This match's live group of 'match' events is reversed in reverse id order, restoring each
--      from_position. The live group is the newest created_at among 'match' events that are not
--      older than this match's latest 'staff_edit' (a revise writes its staff_edits and any new
--      group in one transaction, so they share created_at; an adjust with no new moves leaves no
--      live group). Each move back is recorded as a 'staff_edit' event. Events are never deleted
--      or updated (ladder_events is append-only).
--   3. Void: status 'void'. Adjust: new winner/frames/rules/date, then p_moves (computed in TS with
--      applyResult against the board after step 2) are applied as a new 'match' group.
--   4. last_match_at is recomputed for both players; on void the challenge reopens if no other
--      settled match uses it.
-- 'stale_board' (board changed since TS read it) => the caller retries.

create or replace function public.revise_settled_match(
  p_match_id uuid,
  p_void boolean,
  p_winner_id uuid default null,
  p_challenger_frames smallint default null,
  p_opponent_frames smallint default null,
  p_rules public.match_rules default null,
  p_played_at timestamptz default null,
  p_moves jsonb default '[]'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mt public.matches%rowtype;
  ev record;
  cur integer;
  latest timestamptz;
  last_edit timestamptz;
begin
  perform public._lock_ladder();

  select * into mt from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'match_not_found';
  end if;
  if mt.status not in ('confirmed', 'conceded') then
    raise exception 'match_not_settled';
  end if;

  if exists (
    select 1 from public.matches m
    where m.status in ('confirmed', 'conceded')
      and m.id <> mt.id
      and (
        coalesce(m.resolved_at, '-infinity') > coalesce(mt.resolved_at, '-infinity')
        or (
          coalesce(m.resolved_at, '-infinity') = coalesce(mt.resolved_at, '-infinity')
          and m.id > mt.id
        )
      )
  ) then
    raise exception 'later_results_applied';
  end if;

  if not p_void then
    if p_winner_id is null or p_winner_id not in (mt.challenger_id, mt.opponent_id) then
      raise exception 'invalid_result';
    end if;
    if p_challenger_frames is null or p_opponent_frames is null
      or p_rules is null or p_played_at is null then
      raise exception 'invalid_result';
    end if;
    if (p_winner_id = mt.challenger_id and p_challenger_frames <= p_opponent_frames)
      or (p_winner_id = mt.opponent_id and p_opponent_frames <= p_challenger_frames) then
      raise exception 'invalid_result';
    end if;
  end if;

  -- 2. Reverse the live 'match' group for this match.
  select max(created_at) into last_edit
    from public.ladder_events
    where match_id = mt.id and reason = 'staff_edit';
  select max(created_at) into latest
    from public.ladder_events
    where match_id = mt.id and reason = 'match'
      and created_at >= coalesce(last_edit, '-infinity');

  if latest is not null then
    for ev in
      select id, player_id, from_position, to_position
        from public.ladder_events
        where match_id = mt.id and reason = 'match' and created_at = latest
        order by id desc
    loop
      select position into cur from public.players where id = ev.player_id for update;
      if cur is distinct from ev.to_position or ev.from_position is null then
        raise exception 'stale_board';
      end if;
      update public.players set position = ev.from_position where id = ev.player_id;
      insert into public.ladder_events
          (player_id, from_position, to_position, reason, match_id, challenge_id)
        values (ev.player_id, cur, ev.from_position, 'staff_edit', mt.id, mt.challenge_id);
    end loop;
  end if;

  -- 3. Void or adjust.
  if p_void then
    update public.matches set status = 'void', resolved_at = now() where id = mt.id;

    if mt.challenge_id is not null and not exists (
      select 1 from public.matches m
      where m.challenge_id = mt.challenge_id
        and m.id <> mt.id
        and m.status in ('confirmed', 'conceded')
    ) then
      update public.challenges set status = 'open', closed_at = null where id = mt.challenge_id;
    end if;
  else
    update public.matches
      set winner_id = p_winner_id,
          challenger_frames = p_challenger_frames,
          opponent_frames = p_opponent_frames,
          rules = p_rules,
          played_at = p_played_at
      where id = mt.id;
    perform public._apply_moves(p_moves, 'match', mt.id, mt.challenge_id);
  end if;

  -- 4. Activity from what's still settled.
  update public.players p
    set last_match_at = (
      select max(m.played_at) from public.matches m
      where m.status in ('confirmed', 'conceded')
        and (m.challenger_id = p.id or m.opponent_id = p.id)
    )
    where p.id in (mt.challenger_id, mt.opponent_id);
end;
$$;

revoke execute on function public.revise_settled_match(
  uuid, boolean, uuid, smallint, smallint, public.match_rules, timestamptz, jsonb
) from public, anon, authenticated;
grant execute on function public.revise_settled_match(
  uuid, boolean, uuid, smallint, smallint, public.match_rules, timestamptz, jsonb
) to service_role;
