import { londonDate } from "./report";

/** A match row as read from the DB, with player names resolved. Server-side only (has user ids). */
export type MatchRaw = {
  id: string;
  challengerId: string;
  opponentId: string;
  winnerId: string;
  challengerFrames: number;
  opponentFrames: number;
  challengerName: string;
  opponentName: string;
  status: "pending" | "confirmed" | "conceded" | "disputed" | "void";
  playedAt: string;
  confirmBy: string;
  reportedByUser: string | null;
  reportedByStaff: boolean;
};

/** What the client sees: no user ids, from my point of view. */
export type MatchView = {
  matchId: string;
  opponentName: string;
  myFrames: number;
  theirFrames: number;
  iWon: boolean;
  score: string;
  result: "Won" | "Lost";
  playedOn: string;
  status: MatchRaw["status"];
  statusLabel: string;
  /** Pending only. */
  deadline: string | null;
};

export type MatchInbox = {
  waitingForYou: MatchView[];
  waitingForThem: MatchView[];
  recent: MatchView[];
};

const STATUS_LABEL: Record<MatchRaw["status"], string> = {
  pending: "Waiting for confirmation",
  confirmed: "Confirmed",
  conceded: "Accepted (not confirmed in time)",
  disputed: "Disputed, waiting for staff",
  void: "Thrown out by staff",
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole London calendar days from `now` to `deadline`: "3 days left", "1 day left", "due today", "overdue". */
export function deadlineText(deadlineIso: string, now: Date): string {
  const deadline = new Date(deadlineIso);
  if (Number.isNaN(deadline.getTime())) return "";
  if (deadline.getTime() < now.getTime()) return "overdue";
  const days = Math.round(
    (Date.parse(`${londonDate(deadline)}T00:00:00Z`) - Date.parse(`${londonDate(now)}T00:00:00Z`)) /
      DAY_MS,
  );
  if (days <= 0) return "due today";
  return days === 1 ? "1 day left" : `${days} days left`;
}

/** "Thu 27 Nov" in London. */
export function formatPlayedOn(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
}

/** My frames first: "3–1". */
export function scoreText(myFrames: number, theirFrames: number): string {
  return `${myFrames}–${theirFrames}`;
}

export function toMatchView(m: MatchRaw, myPlayerId: string, now: Date): MatchView {
  const iAmChallenger = m.challengerId === myPlayerId;
  const myFrames = iAmChallenger ? m.challengerFrames : m.opponentFrames;
  const theirFrames = iAmChallenger ? m.opponentFrames : m.challengerFrames;
  const iWon = m.winnerId === myPlayerId;
  return {
    matchId: m.id,
    opponentName: iAmChallenger ? m.opponentName : m.challengerName,
    myFrames,
    theirFrames,
    iWon,
    score: scoreText(myFrames, theirFrames),
    result: iWon ? "Won" : "Lost",
    playedOn: formatPlayedOn(m.playedAt),
    status: m.status,
    statusLabel: STATUS_LABEL[m.status],
    deadline: m.status === "pending" ? deadlineText(m.confirmBy, now) : null,
  };
}

/**
 * Split my matches into the inbox buckets:
 * - waitingForYou: pending, reported by someone else (not me, not staff)
 * - waitingForThem: pending, reported by me
 * - recent: the latest settled/disputed results (newest first, up to `recentLimit`)
 * Matches I'm not in are ignored.
 */
export function groupMatches(
  rows: readonly MatchRaw[],
  me: { playerId: string; userId: string },
  now: Date,
  recentLimit = 10,
): MatchInbox {
  const inbox: MatchInbox = { waitingForYou: [], waitingForThem: [], recent: [] };
  const mine = rows
    .filter((m) => m.challengerId === me.playerId || m.opponentId === me.playerId)
    .sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt));

  for (const m of mine) {
    const view = toMatchView(m, me.playerId, now);
    if (m.status === "pending") {
      const reportedByMe = !m.reportedByStaff && m.reportedByUser === me.userId;
      (reportedByMe ? inbox.waitingForThem : inbox.waitingForYou).push(view);
    } else if (inbox.recent.length < recentLimit) {
      inbox.recent.push(view);
    }
  }
  // Most urgent first.
  inbox.waitingForYou.sort((a, b) => urgency(rows, a) - urgency(rows, b));
  return inbox;
}

function urgency(rows: readonly MatchRaw[], v: MatchView): number {
  return Date.parse(rows.find((r) => r.id === v.matchId)?.confirmBy ?? "") || Infinity;
}
