import { LADDER_RULES } from "@/lib/ladder/rules";
import type { BoardRow } from "./board";
import { addCalendarDays } from "./challenge-rules";
import { londonDate } from "./report";

/**
 * Prize standings and snapshot planning. Pure: no server-only imports.
 *
 * Definitions (prototype/config.js, rules.ts):
 * - Top of the ladder: whoever is at the top of the board now.
 * - Most improved: biggest climb from the baseline snapshot to now. Baseline
 *   = each player's latest snapshot dated on or before cycle start and no
 *   earlier than cycle start minus improvementLookbackDays (TBC). No baseline
 *   in that range → not eligible. Ties: fewer matches in the window, then name.
 * - Heroic fail: "most games played and lost" (prototype wording), counting
 *   confirmed/conceded losses in the window. Ties: smallest average frame
 *   margin, then name. (OPEN_QUESTIONS #14: should it only count losses as
 *   challenger against someone above?)
 */

export type CycleWindow = {
  /** YYYY-MM-DD, inclusive. */
  startsOn: string;
  /** YYYY-MM-DD, exclusive; null = open-ended. */
  endsOn: string | null;
  /** True when there's no prize_cycles row and dates are placeholders. */
  provisional: boolean;
};

/**
 * The current cycle from prize_cycles, else a provisional calendar-month
 * window (cycle length is still TBC, OPEN_QUESTIONS #1).
 */
export function cycleWindow(
  cycle: { startsOn: string; endsOn: string | null } | null,
  today: string,
): CycleWindow {
  if (cycle) return { startsOn: cycle.startsOn, endsOn: cycle.endsOn, provisional: false };
  const [y, m] = today.split("-").map(Number) as [number, number];
  const startsOn = `${y}-${String(m).padStart(2, "0")}-01`;
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  return { startsOn, endsOn: next, provisional: true };
}

/** Snapshot dates that can serve as the most-improved baseline. */
export function baselineRange(
  startsOn: string,
  lookbackDays: number = LADDER_RULES.improvementLookbackDays,
): { from: string; to: string } {
  return { from: addCalendarDays(startsOn, -lookbackDays), to: startsOn };
}

export type SnapshotRow = { date: string; playerId: string; position: number };

/** Each player's latest snapshot position within [from, to]. */
export function pickBaseline(
  snapshots: readonly SnapshotRow[],
  range: { from: string; to: string },
): Map<string, number> {
  const best = new Map<string, SnapshotRow>();
  for (const s of snapshots) {
    if (s.date < range.from || s.date > range.to) continue;
    const cur = best.get(s.playerId);
    if (!cur || s.date > cur.date) best.set(s.playerId, s);
  }
  return new Map([...best].map(([id, s]) => [id, s.position]));
}

export type WindowMatch = {
  challengerId: string;
  opponentId: string;
  winnerId: string;
  challengerFrames: number;
  opponentFrames: number;
  playedAt: string;
  status: string;
};

export type PrizeEntry = { playerId: string; name: string; value: number; detail: string };
export type Standings = {
  top: PrizeEntry[];
  mostImproved: PrizeEntry[];
  heroicFail: PrizeEntry[];
};

/** Settled matches played inside the window, by London date. */
export function matchesInWindow(
  matches: readonly WindowMatch[],
  window: Pick<CycleWindow, "startsOn" | "endsOn">,
): WindowMatch[] {
  return matches.filter((m) => {
    if (m.status !== "confirmed" && m.status !== "conceded") return false;
    const day = londonDate(new Date(m.playedAt));
    return day >= window.startsOn && (window.endsOn === null || day < window.endsOn);
  });
}

const byName = (names: Map<string, string>) => (a: string, b: string) =>
  (names.get(a) ?? "").localeCompare(names.get(b) ?? "");

/** Standings for active players; each list is the top `n`. */
export function computeStandings(
  rows: readonly BoardRow[],
  baseline: Map<string, number>,
  matches: readonly WindowMatch[],
  n = 3,
): Standings {
  const active = rows.filter((r) => r.active).sort((a, b) => a.position - b.position);
  const names = new Map(active.map((r) => [r.playerId, r.displayName]));
  const nameCmp = byName(names);

  const top: PrizeEntry[] = active.slice(0, n).map((r, i) => ({
    playerId: r.playerId,
    name: r.displayName,
    value: i + 1,
    detail: `#${i + 1} on the board`,
  }));

  const played = new Map<string, number>();
  const losses = new Map<string, { count: number; margin: number }>();
  for (const m of matches) {
    for (const id of [m.challengerId, m.opponentId]) played.set(id, (played.get(id) ?? 0) + 1);
    const loserId = m.winnerId === m.challengerId ? m.opponentId : m.challengerId;
    const margin = Math.abs(m.challengerFrames - m.opponentFrames);
    const l = losses.get(loserId) ?? { count: 0, margin: 0 };
    losses.set(loserId, { count: l.count + 1, margin: l.margin + margin });
  }

  const mostImproved = active
    .filter((r) => baseline.has(r.playerId))
    .map((r) => ({ r, climb: baseline.get(r.playerId)! - r.position }))
    .filter((x) => x.climb > 0)
    .sort(
      (a, b) =>
        b.climb - a.climb ||
        (played.get(a.r.playerId) ?? 0) - (played.get(b.r.playerId) ?? 0) ||
        nameCmp(a.r.playerId, b.r.playerId),
    )
    .slice(0, n)
    .map(({ r, climb }) => ({
      playerId: r.playerId,
      name: r.displayName,
      value: climb,
      detail: `Up ${climb} ${climb === 1 ? "place" : "places"} (from #${baseline.get(r.playerId)} to #${r.position})`,
    }));

  const heroicFail = [...losses]
    .filter(([id]) => names.has(id))
    .map(([id, l]) => ({ id, count: l.count, avgMargin: l.margin / l.count }))
    .sort((a, b) => b.count - a.count || a.avgMargin - b.avgMargin || nameCmp(a.id, b.id))
    .slice(0, n)
    .map((x) => ({
      playerId: x.id,
      name: names.get(x.id)!,
      value: x.count,
      detail: `${x.count} ${x.count === 1 ? "loss" : "losses"}, average margin ${x.avgMargin.toFixed(1)} frames`,
    }));

  return { top, mostImproved, heroicFail };
}

/**
 * Snapshot rows to insert for `date`, or null if that date already has a
 * snapshot (idempotent: at most one snapshot per London day).
 */
export function planSnapshot(
  rows: readonly BoardRow[],
  date: string,
  alreadyTaken: boolean,
): { snapshot_date: string; player_id: string; position: number }[] | null {
  if (alreadyTaken) return null;
  return rows
    .filter((r) => r.active)
    .map((r) => ({ snapshot_date: date, player_id: r.playerId, position: r.position }));
}
