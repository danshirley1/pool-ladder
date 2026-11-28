import { deadlineText, formatPlayedOn } from "./matches";

/** Staff results queue. Pure: no server-only imports. */

export type QueueRaw = {
  id: string;
  status: "pending" | "disputed";
  createdAt: string;
  playedAt: string;
  confirmBy: string;
  winnerId: string;
  challengerId: string;
  opponentId: string;
  challengerFrames: number;
  opponentFrames: number;
  challengerName: string;
  opponentName: string;
};

export type QueueRow = {
  matchId: string;
  status: QueueRaw["status"];
  statusLabel: string;
  winnerName: string;
  loserName: string;
  score: string;
  playedOn: string;
  reportedOn: string;
  /** Pending only: "3 days left", "due today", "overdue". */
  deadline: string | null;
};

/** Oldest report first, so nothing waits at the bottom of the pile. */
export function toQueueRows(rows: readonly QueueRaw[], now: Date): QueueRow[] {
  return [...rows]
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id))
    .map((r) => {
      const challengerWon = r.winnerId === r.challengerId;
      const winnerFrames = challengerWon ? r.challengerFrames : r.opponentFrames;
      const loserFrames = challengerWon ? r.opponentFrames : r.challengerFrames;
      return {
        matchId: r.id,
        status: r.status,
        statusLabel: r.status === "disputed" ? "Disputed" : "Waiting for confirmation",
        winnerName: challengerWon ? r.challengerName : r.opponentName,
        loserName: challengerWon ? r.opponentName : r.challengerName,
        score: `${winnerFrames}–${loserFrames}`,
        playedOn: formatPlayedOn(r.playedAt),
        reportedOn: formatPlayedOn(r.createdAt),
        deadline: r.status === "pending" ? deadlineText(r.confirmBy, now) : null,
      };
    });
}
