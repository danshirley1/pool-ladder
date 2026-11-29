import { windowDistance } from "@/lib/ladder/ladder";
import { LADDER_RULES } from "@/lib/ladder/rules";
import { WINDOW_RULES, type WindowRules } from "@/lib/provisional";

/** One rung of the ladder as the UI needs it. */
export type BoardRow = {
  playerId: string;
  displayName: string;
  /** Stored position. Unique, but may have gaps. */
  position: number;
  /** Managed by staff (no login of their own). */
  managed: boolean;
  active: boolean;
  /** Last resolved match (players.last_match_at). */
  lastPlayedAt: string | null;
  /** Players this player has an open challenge with, either direction. */
  openChallengeWith: string[];
};

/**
 * Indices of the active rungs in the window on one side of `from` (dir -1 =
 * above, +1 = below), in board order, using the shared windowDistance (so
 * results, challenges and the board count places the same way).
 */
function windowSide(
  ordered: readonly BoardRow[],
  from: number,
  dir: -1 | 1,
  maxGap: number,
  inactiveCount: boolean,
): number[] {
  const ids = ordered.map((r) => r.playerId);
  const active = new Set(ordered.filter((r) => r.active).map((r) => r.playerId));
  const out: number[] = [];
  for (let i = from + dir; i >= 0 && i < ordered.length; i += dir) {
    if (windowDistance(ids, from, i, (id) => active.has(id), inactiveCount) > maxGap) break;
    if (ordered[i]!.active) out.push(i);
  }
  return out;
}

/**
 * Players the actor may challenge: up to maxChallengeGap places above them in
 * board order (like canChallenge, so gaps in stored positions don't matter;
 * inactive players counted per WindowRules). Excludes the actor, inactive
 * players and anyone the actor already has an open challenge with; with
 * allowChallengeWhenTargetHasOpenChallenge false, also anyone who has an open
 * challenge with someone else. Empty if the actor isn't on the ladder or is
 * inactive.
 */
export function challengeableFor(
  rows: readonly BoardRow[],
  actorPlayerId: string | null | undefined,
  maxGap: number = LADDER_RULES.maxChallengeGap,
  rules: WindowRules = WINDOW_RULES,
): Set<string> {
  const result = new Set<string>();
  if (!actorPlayerId) return result;

  const ordered = [...rows].sort((a, b) => a.position - b.position);
  const actorIndex = ordered.findIndex((r) => r.playerId === actorPlayerId);
  if (actorIndex === -1) return result;
  const actor = ordered[actorIndex]!;
  if (!actor.active) return result;

  for (const i of windowSide(
    ordered,
    actorIndex,
    -1,
    maxGap,
    rules.inactiveCountInChallengeWindow,
  )) {
    const target = ordered[i]!;
    if (actor.openChallengeWith.includes(target.playerId)) continue;
    if (target.openChallengeWith.includes(actor.playerId)) continue;
    if (!rules.allowChallengeWhenTargetHasOpenChallenge && target.openChallengeWith.length > 0) {
      continue;
    }
    result.add(target.playerId);
  }
  return result;
}

/**
 * Who the player can report a result against: active players within
 * maxChallengeGap places above or below them in board order (the same window
 * counting as challengeableFor), plus anyone they have an open challenge with
 * (even outside the window). Excludes themselves. Ordered by position. Empty
 * if they're not on the ladder.
 */
export function reportableOpponents(
  rows: readonly BoardRow[],
  myPlayerId: string | null | undefined,
  maxGap: number = LADDER_RULES.maxChallengeGap,
  rules: WindowRules = WINDOW_RULES,
): BoardRow[] {
  if (!myPlayerId) return [];
  const ordered = [...rows].sort((a, b) => a.position - b.position);
  const myIndex = ordered.findIndex((r) => r.playerId === myPlayerId);
  if (myIndex === -1) return [];
  const me = ordered[myIndex]!;

  const inWindow = new Set<number>(
    me.active
      ? [
          ...windowSide(ordered, myIndex, -1, maxGap, rules.inactiveCountInChallengeWindow),
          ...windowSide(ordered, myIndex, 1, maxGap, rules.inactiveCountInChallengeWindow),
        ]
      : [],
  );
  return ordered.filter((r, i) => {
    if (r.playerId === myPlayerId) return false;
    if (me.openChallengeWith.includes(r.playerId) || r.openChallengeWith.includes(myPlayerId)) {
      return true;
    }
    return inWindow.has(i);
  });
}

/**
 * Active players in stored-position order, each with the number the ladder shows: 1..n with no
 * gaps, so inactive players (and other gaps) don't leave holes. Stored positions are unchanged
 * and still drive challenge windows; this is display only (board and bar TV).
 */
export function displayPositions<R extends Pick<BoardRow, "position" | "active">>(
  rows: readonly R[],
): { row: R; shown: number }[] {
  return rows
    .filter((r) => r.active)
    .sort((a, b) => a.position - b.position)
    .map((row, i) => ({ row, shown: i + 1 }));
}
