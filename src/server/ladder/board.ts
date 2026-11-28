import { LADDER_RULES } from "@/lib/ladder/rules";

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
 * Players the actor may challenge: up to maxChallengeGap places above them,
 * counted in board order (like canChallenge in lib/ladder, so gaps in stored
 * positions don't matter). Excludes the actor, inactive players and anyone the
 * actor already has an open challenge with. Empty if the actor isn't on the
 * ladder or is inactive.
 */
export function challengeableFor(
  rows: readonly BoardRow[],
  actorPlayerId: string | null | undefined,
  maxGap: number = LADDER_RULES.maxChallengeGap,
): Set<string> {
  const result = new Set<string>();
  if (!actorPlayerId) return result;

  const ordered = [...rows].sort((a, b) => a.position - b.position);
  const actorIndex = ordered.findIndex((r) => r.playerId === actorPlayerId);
  if (actorIndex === -1) return result;
  const actor = ordered[actorIndex]!;
  if (!actor.active) return result;

  for (let i = Math.max(0, actorIndex - maxGap); i < actorIndex; i++) {
    const target = ordered[i]!;
    if (!target.active) continue;
    if (actor.openChallengeWith.includes(target.playerId)) continue;
    if (target.openChallengeWith.includes(actor.playerId)) continue;
    result.add(target.playerId);
  }
  return result;
}
