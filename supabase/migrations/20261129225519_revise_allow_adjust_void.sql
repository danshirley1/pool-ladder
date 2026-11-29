-- Staff may adjust a voided result (pl-adjust-void). Same signature, grants and revokes as
-- 20261129181256_revise_settled_match.sql; only these changes:
--   * status 'void' is accepted for an adjust (p_void false). Voiding a void still raises
--     match_not_settled.
--   * The later-results check is unchanged for confirmed/conceded rows (only other confirmed/
--     conceded rows count, so a void is never "later"). It is skipped when adjusting a void: a void
--     has no live moves to reverse, so it may be adjusted while later confirmed results exist.
--   * Adjusting a void sets it back to 'confirmed' (resolved_at now()) and closes its challenge
--     if that is still open ('played', like resolve_match). Its live 'match' group is empty (moves
--     were reversed when it was voided, or it never moved anyone), so p_moves are computed in TS
--     against the current board and applied as a new 'match' group.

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
  if mt.status not in ('confirmed', 'conceded', 'void') or (p_void and mt.status = 'void') then
    raise exception 'match_not_settled';
  end if;

  -- A void has no live moves to reverse, so later results can't be corrupted by adjusting it.
  if mt.status <> 'void' and exists (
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
    if mt.status = 'void' then
      update public.matches set status = 'confirmed', resolved_at = now() where id = mt.id;
      if mt.challenge_id is not null then
        update public.challenges
          set status = 'played', closed_at = now()
          where id = mt.challenge_id and status = 'open';
      end if;
    end if;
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
