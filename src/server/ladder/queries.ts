import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { BoardRow } from "./board";
import type { MatchRaw } from "./matches";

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
