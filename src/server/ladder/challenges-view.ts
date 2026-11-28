import { deadlineText, formatPlayedOn } from "./matches";

/** My challenges page. Pure: no server-only imports. */

export type ChallengeStatus = "open" | "played" | "forfeited" | "withdrawn";

export type ChallengeRaw = {
  id: string;
  challengerId: string;
  opponentId: string;
  challengerName: string;
  opponentName: string;
  status: ChallengeStatus;
  issuedAt: string;
  playBy: string;
  closedAt: string | null;
};

export type ChallengeView = {
  challengeId: string;
  /** The other player. */
  otherId: string;
  otherName: string;
  issuedOn: string;
  /** Open only: "3 days left", "due today", "overdue". */
  countdown: string | null;
  status: ChallengeStatus;
  statusLabel: string;
  iChallenged: boolean;
};

export type ChallengeInbox = {
  youChallenged: ChallengeView[];
  challengedYou: ChallengeView[];
  recent: ChallengeView[];
};

const STATUS_LABEL: Record<ChallengeStatus, string> = {
  open: "Open",
  played: "Played",
  forfeited: "Forfeited",
  withdrawn: "Withdrawn",
};

export function toChallengeView(c: ChallengeRaw, myPlayerId: string, now: Date): ChallengeView {
  const iChallenged = c.challengerId === myPlayerId;
  return {
    challengeId: c.id,
    otherId: iChallenged ? c.opponentId : c.challengerId,
    otherName: iChallenged ? c.opponentName : c.challengerName,
    issuedOn: formatPlayedOn(c.issuedAt),
    countdown: c.status === "open" ? deadlineText(c.playBy, now) : null,
    status: c.status,
    statusLabel: STATUS_LABEL[c.status],
    iChallenged,
  };
}

/**
 * Open challenges split by direction (soonest play-by first), plus the latest
 * closed ones (newest first, up to `recentLimit`). Challenges I'm not in are ignored.
 */
export function groupChallenges(
  rows: readonly ChallengeRaw[],
  myPlayerId: string,
  now: Date,
  recentLimit = 10,
): ChallengeInbox {
  const mine = rows.filter((c) => c.challengerId === myPlayerId || c.opponentId === myPlayerId);
  const open = mine
    .filter((c) => c.status === "open")
    .sort((a, b) => Date.parse(a.playBy) - Date.parse(b.playBy));
  const closed = mine
    .filter((c) => c.status !== "open")
    .sort((a, b) => Date.parse(b.closedAt ?? b.issuedAt) - Date.parse(a.closedAt ?? a.issuedAt))
    .slice(0, recentLimit);

  return {
    youChallenged: open
      .filter((c) => c.challengerId === myPlayerId)
      .map((c) => toChallengeView(c, myPlayerId, now)),
    challengedYou: open
      .filter((c) => c.opponentId === myPlayerId)
      .map((c) => toChallengeView(c, myPlayerId, now)),
    recent: closed.map((c) => toChallengeView(c, myPlayerId, now)),
  };
}
