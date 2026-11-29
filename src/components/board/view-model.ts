import { displayPositions, type BoardRow } from "@/server/ladder/board";

/**
 * A board row as sent to the browser: active players only, no challenge pairings. `position` is
 * the displayed number (1..n among active players), not the stored position.
 */
export type BoardApiRow = {
  playerId: string;
  displayName: string;
  position: number;
  managed: boolean;
  lastPlayedAt: string | null;
  /** An open challenge between the signed-in player and this player (either direction). */
  challengeOpen: boolean;
};

/** Shape of GET /api/board. */
export type BoardResponse = {
  rows: BoardApiRow[];
  challengeable: string[];
  me: string | null;
};

/**
 * Server side: trim the read model to what the board shows. Active rows only, numbered 1..n
 * (displayPositions), `openChallengeWith` replaced by a per-row `challengeOpen` for the viewer.
 */
export function toBoardResponse(
  rows: readonly BoardRow[],
  me: string | null,
  challengeable: Iterable<string>,
): BoardResponse {
  const meRow = me ? rows.find((r) => r.playerId === me) : undefined;
  const openWithMe = (r: BoardRow) =>
    !!me &&
    r.playerId !== me &&
    (r.openChallengeWith.includes(me) || !!meRow?.openChallengeWith.includes(r.playerId));
  return {
    rows: displayPositions(rows).map(({ row: r, shown }) => ({
      playerId: r.playerId,
      displayName: r.displayName,
      position: shown,
      managed: r.managed,
      lastPlayedAt: r.lastPlayedAt,
      challengeOpen: openWithMe(r),
    })),
    challengeable: [...challengeable],
    me,
  };
}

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

/** Ordered by position, flagged for the signed-in player. */
export function toBoardView(res: BoardResponse, now: number): BoardViewRow[] {
  const challengeable = new Set(res.challengeable);
  return [...res.rows]
    .sort((a, b) => a.position - b.position)
    .map((r) => ({
      playerId: r.playerId,
      position: r.position,
      displayName: r.displayName,
      managed: r.managed,
      lastPlayed: formatLastPlayed(r.lastPlayedAt, now),
      isMe: r.playerId === res.me,
      challengeable: challengeable.has(r.playerId),
      challengeOpen: r.challengeOpen,
    }));
}
