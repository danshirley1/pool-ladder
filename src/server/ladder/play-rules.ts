import type { PlayInvite } from "@/lib/ladder/play-invite";
import type { BoardRow } from "./board";
import { challengeEligibility } from "./challenge-rules";
import type { LadderErrorCode } from "./errors";

/** QR play flow decisions. Pure: no server-only imports. */

export type PlayablePartners = {
  /** Can be invited now (eligible in either direction), by position. */
  partners: BoardRow[];
  /** Already have an open challenge with me: report the result instead. */
  alreadySet: BoardRow[];
};

const openBetween = (a: BoardRow, b: BoardRow) =>
  a.openChallengeWith.includes(b.playerId) || b.openChallengeWith.includes(a.playerId);

/**
 * Who I can invite by QR: active, self-serve (managed players can't scan)
 * players where a challenge is allowed in either direction under the normal
 * rules (window, inactive handling, open-challenge rule). Players I already
 * have an open challenge with are listed separately.
 */
export function playablePartners(rows: readonly BoardRow[], myId: string): PlayablePartners {
  const me = rows.find((r) => r.playerId === myId);
  const out: PlayablePartners = { partners: [], alreadySet: [] };
  if (!me) return out;
  const ordered = [...rows].sort((a, b) => a.position - b.position);
  for (const them of ordered) {
    if (them.playerId === myId) continue;
    if (openBetween(me, them)) {
      out.alreadySet.push(them);
      continue;
    }
    if (!them.active || them.managed) continue;
    if (
      challengeEligibility(rows, myId, them.playerId).ok ||
      challengeEligibility(rows, them.playerId, myId).ok
    ) {
      out.partners.push(them);
    }
  }
  return out;
}

export type ConfirmDecision =
  | { kind: "start"; challengerId: string; opponentId: string }
  | { kind: "already"; challengeId: string }
  | { kind: "error"; code: LadderErrorCode; message: string };

/**
 * Should confirming this invite start a game? Re-checks eligibility against
 * fresh rows; an existing open challenge between the pair makes a rescan or
 * double confirm idempotent ("already"), never a second challenge.
 */
export function decideConfirm({
  rows,
  invite,
  actorPlayerId,
  openChallengeBetween,
  now,
}: {
  rows: readonly BoardRow[];
  invite: PlayInvite;
  actorPlayerId: string;
  /** Id of an open challenge between inviter and partner, if any. */
  openChallengeBetween: string | null;
  now: number;
}): ConfirmDecision {
  const name = (id: string) =>
    rows.find((r) => r.playerId === id)?.displayName ?? "the other player";
  const inviter = name(invite.i);
  const partner = name(invite.p);

  if (now >= invite.exp) {
    return {
      kind: "error",
      code: "not_open",
      message: `This invite has expired. Ask ${inviter} to start again.`,
    };
  }
  if (actorPlayerId === invite.i) {
    return {
      kind: "error",
      code: "invalid",
      message: `You can't confirm your own invite — show it to ${partner}.`,
    };
  }
  if (actorPlayerId !== invite.p) {
    return { kind: "error", code: "forbidden", message: "This invite is for someone else." };
  }
  if (openChallengeBetween) return { kind: "already", challengeId: openChallengeBetween };

  const forward = challengeEligibility(rows, invite.i, invite.p);
  if (forward.ok) return { kind: "start", challengerId: invite.i, opponentId: invite.p };
  const backward = challengeEligibility(rows, invite.p, invite.i);
  if (backward.ok) return { kind: "start", challengerId: invite.p, opponentId: invite.i };

  // Explain using the natural direction: the lower-placed player challenging up.
  const inviterRow = rows.find((r) => r.playerId === invite.i);
  const partnerRow = rows.find((r) => r.playerId === invite.p);
  const inviterIsLower = !!inviterRow && !!partnerRow && inviterRow.position > partnerRow.position;
  const reason = inviterIsLower ? forward : backward;
  return {
    kind: "error",
    code: reason.ok ? "invalid" : reason.code,
    message: `This game is no longer possible: ${reason.ok ? "the ladder changed" : reason.message}.`,
  };
}
