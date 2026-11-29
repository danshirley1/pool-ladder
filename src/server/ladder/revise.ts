import type { Board } from "@/lib/ladder/ladder";

/**
 * Revising a settled result (staff void/adjust). Pure: mirrors the rules in the
 * revise_settled_match SQL so TS can compute moves and the UI can explain refusals.
 */

export type MatchEvent = {
  id: number;
  matchId: string;
  playerId: string;
  from: number | null;
  to: number;
  reason: "match" | "staff_edit";
  createdAt: string;
};

const ms = (iso: string) => Date.parse(iso);

/**
 * A match's live 'match' events: the newest created_at group among 'match' events not older than
 * the match's latest 'staff_edit' (a revise writes its staff_edits and new group in one
 * transaction, so they share created_at). Ordered by id. Empty when there's nothing to reverse.
 */
export function liveMatchGroup(events: readonly MatchEvent[]): MatchEvent[] {
  const edits = events.filter((e) => e.reason === "staff_edit").map((e) => ms(e.createdAt));
  const floor = edits.length ? Math.max(...edits) : -Infinity;
  const candidates = events.filter((e) => e.reason === "match" && ms(e.createdAt) >= floor);
  if (candidates.length === 0) return [];
  const latest = Math.max(...candidates.map((e) => ms(e.createdAt)));
  return candidates.filter((e) => ms(e.createdAt) === latest).sort((a, b) => a.id - b.id);
}

/** Live groups for many matches at once (for movement text). */
export function liveGroupsByMatch(events: readonly MatchEvent[]): Map<string, MatchEvent[]> {
  const byMatch = new Map<string, MatchEvent[]>();
  for (const e of events) byMatch.set(e.matchId, [...(byMatch.get(e.matchId) ?? []), e]);
  return new Map([...byMatch].map(([id, evs]) => [id, liveMatchGroup(evs)]));
}

export class StaleBoardError extends Error {
  constructor() {
    super("stale_board");
  }
}

/**
 * The board after undoing `group` (reverse id order, each player back to `from`). Throws
 * StaleBoardError if a player isn't where the event left them, like the SQL.
 */
export function reverseBoard(
  rows: readonly { id: string; position: number }[],
  group: readonly Pick<MatchEvent, "id" | "playerId" | "from" | "to">[],
): Board {
  const pos = new Map(rows.map((r) => [r.id, r.position]));
  for (const e of [...group].sort((a, b) => b.id - a.id)) {
    if (pos.get(e.playerId) !== e.to || e.from === null) throw new StaleBoardError();
    pos.set(e.playerId, e.from);
  }
  return [...pos].sort((a, b) => a[1] - b[1]).map(([id]) => id);
}

export const LATER_RESULTS_MESSAGE =
  "Later results have already been applied. Change or void the most recent result first.";

/**
 * Why a row can't be revised, or null. A void can always be adjusted (nothing to reverse). A
 * confirmed/conceded row only when it's the most recent of those (voids don't count as later).
 */
export function reviseBlock(
  matchId: string,
  latestSettledId: string | null,
  status?: string,
): string | null {
  if (status === "void") return null;
  return matchId === latestSettledId ? null : LATER_RESULTS_MESSAGE;
}
