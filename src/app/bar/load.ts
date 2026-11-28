import "server-only";
import { createUserClient } from "@/lib/supabase/server";
import { buildBarData, type BarData, type OpenChallengeRaw } from "@/server/ladder/bar";
import { addCalendarDays } from "@/server/ladder/challenge-rules";
import {
  baselineRange,
  computeStandings,
  cycleWindow,
  matchesInWindow,
  pickBaseline,
} from "@/server/ladder/prizes";
import {
  getBoardRows,
  getCurrentPrizeCycle,
  getResults,
  getSettledMatchesSince,
  getSnapshots,
} from "@/server/ladder/queries";
import { londonDate } from "@/server/ladder/report";

/** Everything the pub TV shows, from public data (RLS) only. */
export async function loadBar(now = new Date()): Promise<BarData> {
  const db = await createUserClient();
  const today = londonDate(now);
  const window = cycleWindow(await getCurrentPrizeCycle(db, today), today);
  const range = baselineRange(window.startsOn);

  const [rows, openRes, results, snapshots, settled] = await Promise.all([
    getBoardRows(db),
    db
      .from("challenges")
      .select("id, challenger_id, opponent_id, play_by")
      .eq("status", "open")
      .order("play_by", { ascending: true })
      .limit(50),
    getResults(db, { statuses: ["confirmed", "conceded"], before: null, limit: 5 }),
    getSnapshots(db, range),
    getSettledMatchesSince(db, `${addCalendarDays(window.startsOn, -1)}T00:00:00Z`),
  ]);
  if (openRes.error) throw new Error(openRes.error.message);

  const name = new Map(rows.map((r) => [r.playerId, r.displayName]));
  const open: OpenChallengeRaw[] = (openRes.data ?? []).map((c) => ({
    id: c.id,
    challengerName: name.get(c.challenger_id) ?? "Unknown player",
    opponentName: name.get(c.opponent_id) ?? "Unknown player",
    playBy: c.play_by,
  }));

  return buildBarData({
    rows,
    open,
    results: results.rows,
    standings: computeStandings(
      rows,
      pickBaseline(snapshots, range),
      matchesInWindow(settled, window),
    ),
    window,
    now,
  });
}
