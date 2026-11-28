import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { BoardRow } from "./board";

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
