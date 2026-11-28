import type { BoardRow } from "@/server/ladder/board";

/** Shape of GET /api/board. */
export type BoardResponse = {
  rows: BoardRow[];
  challengeable: string[];
  me: string | null;
};

export type BoardViewRow = {
  playerId: string;
  position: number;
  displayName: string;
  managed: boolean;
  lastPlayed: string;
  isMe: boolean;
  challengeable: boolean;
  /** An open challenge between me and this player (either direction). */
  challengeOpen: boolean;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;

/** "Today", "Yesterday", "3 days ago", "2 weeks ago", "4 months ago", "Over a year ago", or "—". */
export function formatLastPlayed(iso: string | null | undefined, now: number): string {
  if (!iso) return "—";
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "—";
  const days = Math.max(0, Math.floor((now - then) / DAY_MS));
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 14) return plural(days, "day");
  if (days < 60) return plural(Math.floor(days / 7), "week");
  if (days < 365) return plural(Math.floor(days / 30), "month");
  return "Over a year ago";
}

/** Active players only, ordered by position, flagged for the signed-in player. */
export function toBoardView(res: BoardResponse, now: number): BoardViewRow[] {
  const challengeable = new Set(res.challengeable);
  const meRow = res.me ? res.rows.find((r) => r.playerId === res.me) : undefined;
  const openWithMe = (r: BoardRow) =>
    !!res.me &&
    r.playerId !== res.me &&
    (r.openChallengeWith.includes(res.me) || !!meRow?.openChallengeWith.includes(r.playerId));
  return res.rows
    .filter((r) => r.active)
    .sort((a, b) => a.position - b.position)
    .map((r) => ({
      playerId: r.playerId,
      position: r.position,
      displayName: r.displayName,
      managed: r.managed,
      lastPlayed: formatLastPlayed(r.lastPlayedAt, now),
      isMe: r.playerId === res.me,
      challengeable: challengeable.has(r.playerId),
      challengeOpen: openWithMe(r),
    }));
}
