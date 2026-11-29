import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { BoardRow } from "./board";
import { z } from "zod";
import type { ChallengeRaw } from "./challenges-view";
import type { MatchRaw } from "./matches";
import { fetchAllPages } from "./paginate";
import type { SnapshotRow, WindowMatch } from "./prizes";
import type { QueueRaw } from "./queue";
import type { ResultCursor, ResultRaw, ResultStatus } from "./results";
import { liveGroupsByMatch } from "./revise";

/** Ids are interpolated into PostgREST filters; refuse anything that isn't a uuid. */
const assertUuid = (id: string, what: string) => {
  if (!z.uuid().safeParse(id).success) throw new Error(`Invalid ${what}`);
};

/** Current ladder, ordered by position, with each player's open challenges. Read-only. */
export async function getBoardRows(db: SupabaseClient<Database>): Promise<BoardRow[]> {
  const [players, challenges] = await Promise.all([
    db
      .from("players")
      .select("id, display_name, kind, position, active, last_match_at")
      .order("position"),
    db.from("challenges").select("challenger_id, opponent_id").eq("status", "open"),
  ]);
  if (players.error) throw new Error(players.error.message);
  if (challenges.error) throw new Error(challenges.error.message);

  const openWith = new Map<string, string[]>();
  const link = (a: string, b: string) => openWith.set(a, [...(openWith.get(a) ?? []), b]);
  for (const c of challenges.data ?? []) {
    link(c.challenger_id, c.opponent_id);
    link(c.opponent_id, c.challenger_id);
  }

  return (players.data ?? []).map((p) => ({
    playerId: p.id,
    displayName: p.display_name,
    position: p.position,
    managed: p.kind === "managed",
    active: p.active,
    lastPlayedAt: p.last_match_at,
    openChallengeWith: openWith.get(p.id) ?? [],
  }));
}

/**
 * Matches involving a player (newest first), with both player names. Server-side
 * only: rows carry reported_by_user, which must not reach the client.
 */
export async function getMyMatches(
  db: SupabaseClient<Database>,
  playerId: string,
  limit = 50,
): Promise<MatchRaw[]> {
  assertUuid(playerId, "player id");
  const { data: matches, error } = await db
    .from("matches")
    .select(
      "id, challenger_id, opponent_id, winner_id, challenger_frames, opponent_frames, status, played_at, confirm_by, reported_by_user, reported_by_staff",
    )
    .or(`challenger_id.eq.${playerId},opponent_id.eq.${playerId}`)
    .order("played_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  if (!matches?.length) return [];

  const ids = [...new Set(matches.flatMap((m) => [m.challenger_id, m.opponent_id]))];
  const { data: players, error: pErr } = await db
    .from("players")
    .select("id, display_name")
    .in("id", ids);
  if (pErr) throw new Error(pErr.message);
  const name = new Map((players ?? []).map((p) => [p.id, p.display_name]));

  return matches.map((m) => ({
    id: m.id,
    challengerId: m.challenger_id,
    opponentId: m.opponent_id,
    winnerId: m.winner_id,
    challengerFrames: m.challenger_frames,
    opponentFrames: m.opponent_frames,
    challengerName: name.get(m.challenger_id) ?? "Unknown player",
    opponentName: name.get(m.opponent_id) ?? "Unknown player",
    status: m.status,
    playedAt: m.played_at,
    confirmBy: m.confirm_by,
    reportedByUser: m.reported_by_user,
    reportedByStaff: m.reported_by_staff,
  }));
}

/** How many pending results are waiting for this player to confirm or dispute. */
export async function countWaitingForMe(
  db: SupabaseClient<Database>,
  me: { playerId: string; userId: string },
): Promise<number> {
  assertUuid(me.playerId, "player id");
  assertUuid(me.userId, "user id");
  const { count, error } = await db
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending")
    .eq("reported_by_staff", false)
    .neq("reported_by_user", me.userId)
    .or(`challenger_id.eq.${me.playerId},opponent_id.eq.${me.playerId}`);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/**
 * Public results, newest first by (played_at, id), display columns only (no
 * user ids). Returns up to `limit` rows and the cursor for the next (older) page.
 */
export async function getResults(
  db: SupabaseClient<Database>,
  {
    statuses,
    before,
    limit = 50,
  }: { statuses: ResultStatus[]; before: ResultCursor | null; limit?: number },
): Promise<{ rows: ResultRaw[]; next: ResultCursor | null }> {
  let q = db
    .from("matches")
    .select(
      "id, status, played_at, rules, winner_id, challenger_id, opponent_id, challenger_frames, opponent_frames",
    )
    .in("status", statuses)
    .order("played_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (before) {
    assertUuid(before.id, "cursor");
    const at = new Date(before.playedAt).toISOString();
    q = q.or(`played_at.lt.${at},and(played_at.eq.${at},id.lt.${before.id})`);
  }
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const page = (data ?? []).slice(0, limit);
  if (page.length === 0) return { rows: [], next: null };

  const playerIds = [...new Set(page.flatMap((m) => [m.challenger_id, m.opponent_id]))];
  const [players, events] = await Promise.all([
    db.from("players").select("id, display_name").in("id", playerIds),
    // Both reasons: a staff revise reverses a match's moves (staff_edit) and may add a new group;
    // movement text uses only the live group (liveGroupsByMatch).
    db
      .from("ladder_events")
      .select("id, match_id, player_id, from_position, to_position, reason, created_at")
      .in("reason", ["match", "staff_edit"])
      .in(
        "match_id",
        page.map((m) => m.id),
      ),
  ]);
  if (players.error) throw new Error(players.error.message);
  if (events.error) throw new Error(events.error.message);

  const name = new Map((players.data ?? []).map((p) => [p.id, p.display_name]));
  const live = liveGroupsByMatch(
    (events.data ?? []).map((e) => ({
      id: e.id,
      matchId: e.match_id as string,
      playerId: e.player_id,
      from: e.from_position,
      to: e.to_position,
      reason: e.reason as "match" | "staff_edit",
      createdAt: e.created_at,
    })),
  );
  const move = new Map(
    [...live.values()]
      .flat()
      .map((e) => [`${e.matchId}:${e.playerId}`, { from: e.from, to: e.to }]),
  );

  const rows: ResultRaw[] = page.map((m) => ({
    id: m.id,
    status: m.status,
    playedAt: m.played_at,
    rules: m.rules,
    winnerId: m.winner_id,
    challengerId: m.challenger_id,
    opponentId: m.opponent_id,
    challengerFrames: m.challenger_frames,
    opponentFrames: m.opponent_frames,
    challengerName: name.get(m.challenger_id) ?? "Unknown player",
    opponentName: name.get(m.opponent_id) ?? "Unknown player",
    winnerMove: move.get(`${m.id}:${m.winner_id}`) ?? null,
  }));
  const last = page[page.length - 1]!;
  return {
    rows,
    next: (data ?? []).length > limit ? { playedAt: last.played_at, id: last.id } : null,
  };
}

/**
 * The most recent settled (confirmed/conceded) result, by (resolved_at, id): the only one staff
 * may void or adjust (revise_settled_match enforces the same rule).
 */
export async function getLatestSettledMatchId(
  db: SupabaseClient<Database>,
): Promise<string | null> {
  const { data, error } = await db
    .from("matches")
    .select("id")
    .in("status", ["confirmed", "conceded"])
    .order("resolved_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.id ?? null;
}

/** Pending and disputed results for the staff queue, oldest report first. */
export async function getStaffQueue(
  db: SupabaseClient<Database>,
  limit = 200,
): Promise<QueueRaw[]> {
  const { data, error } = await db
    .from("matches")
    .select(
      "id, status, created_at, played_at, confirm_by, winner_id, challenger_id, opponent_id, challenger_frames, opponent_frames",
    )
    .in("status", ["pending", "disputed"])
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(error.message);
  if (!data?.length) return [];

  const ids = [...new Set(data.flatMap((m) => [m.challenger_id, m.opponent_id]))];
  const { data: players, error: pErr } = await db
    .from("players")
    .select("id, display_name")
    .in("id", ids);
  if (pErr) throw new Error(pErr.message);
  const name = new Map((players ?? []).map((p) => [p.id, p.display_name]));

  return data.map((m) => ({
    id: m.id,
    status: m.status as QueueRaw["status"],
    createdAt: m.created_at,
    playedAt: m.played_at,
    confirmBy: m.confirm_by,
    winnerId: m.winner_id,
    challengerId: m.challenger_id,
    opponentId: m.opponent_id,
    challengerFrames: m.challenger_frames,
    opponentFrames: m.opponent_frames,
    challengerName: name.get(m.challenger_id) ?? "Unknown player",
    opponentName: name.get(m.opponent_id) ?? "Unknown player",
  }));
}

/** Challenges involving a player (newest first), with both names. */
export async function getMyChallenges(
  db: SupabaseClient<Database>,
  playerId: string,
  limit = 60,
): Promise<ChallengeRaw[]> {
  assertUuid(playerId, "player id");
  const { data, error } = await db
    .from("challenges")
    .select("id, challenger_id, opponent_id, status, issued_at, play_by, closed_at")
    .or(`challenger_id.eq.${playerId},opponent_id.eq.${playerId}`)
    .order("issued_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  if (!data?.length) return [];

  const ids = [...new Set(data.flatMap((c) => [c.challenger_id, c.opponent_id]))];
  const { data: players, error: pErr } = await db
    .from("players")
    .select("id, display_name")
    .in("id", ids);
  if (pErr) throw new Error(pErr.message);
  const name = new Map((players ?? []).map((p) => [p.id, p.display_name]));

  return data.map((c) => ({
    id: c.id,
    challengerId: c.challenger_id,
    opponentId: c.opponent_id,
    challengerName: name.get(c.challenger_id) ?? "Unknown player",
    opponentName: name.get(c.opponent_id) ?? "Unknown player",
    status: c.status,
    issuedAt: c.issued_at,
    playBy: c.play_by,
    closedAt: c.closed_at,
  }));
}

/** Open challenges where this player is the one challenged. */
export async function countOpenChallengesAgainst(
  db: SupabaseClient<Database>,
  playerId: string,
): Promise<number> {
  assertUuid(playerId, "player id");
  const { count, error } = await db
    .from("challenges")
    .select("id", { count: "exact", head: true })
    .eq("status", "open")
    .eq("opponent_id", playerId);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** The prize cycle in effect on `today` (latest start on or before it), if any. */
export async function getCurrentPrizeCycle(
  db: SupabaseClient<Database>,
  today: string,
): Promise<{ startsOn: string; endsOn: string | null } | null> {
  const { data, error } = await db
    .from("prize_cycles")
    .select("starts_on, ends_on")
    .lte("starts_on", today)
    .order("starts_on", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { startsOn: data.starts_on, endsOn: data.ends_on } : null;
}

/** Snapshots dated within [from, to]. Paged: can exceed PostgREST's 1000-row cap. */
export async function getSnapshots(
  db: SupabaseClient<Database>,
  range: { from: string; to: string },
): Promise<SnapshotRow[]> {
  const rows = await fetchAllPages((from, to) =>
    db
      .from("position_snapshots")
      .select("snapshot_date, player_id, position")
      .gte("snapshot_date", range.from)
      .lte("snapshot_date", range.to)
      .order("snapshot_date", { ascending: true })
      .order("player_id", { ascending: true })
      .range(from, to),
  );
  return rows.map((s) => ({
    date: s.snapshot_date,
    playerId: s.player_id,
    position: s.position,
  }));
}

/**
 * Confirmed/conceded matches played from `fromIso` (a little wide; filtered by
 * London date later). Paged: can exceed PostgREST's 1000-row cap.
 */
export async function getSettledMatchesSince(
  db: SupabaseClient<Database>,
  fromIso: string,
): Promise<WindowMatch[]> {
  const rows = await fetchAllPages((from, to) =>
    db
      .from("matches")
      .select(
        "id, challenger_id, opponent_id, winner_id, challenger_frames, opponent_frames, played_at, status",
      )
      .in("status", ["confirmed", "conceded"])
      .gte("played_at", fromIso)
      .order("played_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to),
  );
  return rows.map((m) => ({
    challengerId: m.challenger_id,
    opponentId: m.opponent_id,
    winnerId: m.winner_id,
    challengerFrames: m.challenger_frames,
    opponentFrames: m.opponent_frames,
    playedAt: m.played_at,
    status: m.status,
  }));
}
