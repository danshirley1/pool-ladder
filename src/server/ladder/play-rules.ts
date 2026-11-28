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

/** A challenge between the inviter and partner (any status). */
export type PairChallenge = { id: string; status: string; issuedAt: string };

export type InviteUsage = {
  /** The challenge this invite created: the first one between the pair issued at/after invite.iat. */
  used: { id: string; open: boolean } | null;
  /** Any open challenge between the pair (possibly older than the invite). */
  openId: string | null;
};

/**
 * Has this invite already been used? Any challenge between the pair issued
 * at or after the invite was created counts, whatever its status, so a game
 * that's been reported or withdrawn can't be restarted with the same token.
 */
export function inviteUsage(challenges: readonly PairChallenge[], invite: PlayInvite): InviteUsage {
  const since = challenges
    .filter((c) => Date.parse(c.issuedAt) >= invite.iat)
    .sort((a, b) => Date.parse(a.issuedAt) - Date.parse(b.issuedAt))[0];
  const open = challenges.find((c) => c.status === "open");
  return {
    used: since ? { id: since.id, open: since.status === "open" } : null,
    openId: open?.id ?? null,
  };
}

export type InviteState = "waiting" | "confirmed" | "finished" | "expired" | "cancelled";

/**
 * The invite's state for both screens (same rule as confirm):
 * confirmed = a game between them is open (this invite's, or an older one);
 * finished = this invite's game has been reported or withdrawn.
 */
export function deriveInviteState({
  usage,
  live,
  now,
  exp,
}: {
  usage: InviteUsage;
  live: boolean;
  now: number;
  exp: number;
}): InviteState {
  if (usage.used) return usage.used.open ? "confirmed" : "finished";
  if (usage.openId) return "confirmed";
  if (!live) return "cancelled";
  if (now >= exp) return "expired";
  return "waiting";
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
  usage,
  now,
}: {
  rows: readonly BoardRow[];
  invite: PlayInvite;
  actorPlayerId: string;
  /** From inviteUsage: challenges between inviter and partner. */
  usage: InviteUsage;
  now: number;
}): ConfirmDecision {
  const name = (id: string) =>
    rows.find((r) => r.playerId === id)?.displayName ?? "the other player";
  const inviter = name(invite.i);
  const partner = name(invite.p);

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
  // Used already (even if since reported/withdrawn), or they already have a game on: never a second start.
  if (usage.used) return { kind: "already", challengeId: usage.used.id };
  if (usage.openId) return { kind: "already", challengeId: usage.openId };
  if (now >= invite.exp) {
    return {
      kind: "error",
      code: "not_open",
      message: `This invite has expired. Ask ${inviter} to start again.`,
    };
  }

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
