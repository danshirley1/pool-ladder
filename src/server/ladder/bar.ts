import { displayPositions, type BoardRow } from "./board";
import { deadlineText } from "./matches";
import type { CycleWindow, Standings } from "./prizes";
import { toResultRow, type ResultRaw } from "./results";

/** The pub TV view (/bar). Pure: no server-only imports. No user ids or emails. */

export type BarLadderRow = { playerId: string; position: number; name: string; managed: boolean };
export type BarChallenge = { id: string; challenger: string; opponent: string; daysLeft: string };
export type BarResult = {
  id: string;
  winner: string;
  loser: string;
  score: string;
  playedOn: string;
};
export type BarPrize = { title: string; leader: string | null; detail: string | null };

export type BarData = {
  ladder: BarLadderRow[];
  challenges: BarChallenge[];
  results: BarResult[];
  prizes: BarPrize[];
  provisional: boolean;
};

export type OpenChallengeRaw = {
  id: string;
  challengerName: string;
  opponentName: string;
  playBy: string;
};

export const SINGLE_COLUMN_MAX = 16;
export const PAGE_SIZE = 32;
export const CHALLENGE_LIMIT = 6;
export const RESULT_LIMIT = 5;

/** Active players by position, numbered 1..n like the board (displayPositions). */
export function barLadder(rows: readonly BoardRow[]): BarLadderRow[] {
  return displayPositions(rows).map(({ row: r, shown }) => ({
    playerId: r.playerId,
    position: shown,
    name: r.displayName,
    managed: r.managed,
  }));
}

/** One column up to `max` rows; otherwise two balanced columns (left gets the extra). */
export function splitColumns<T>(rows: readonly T[], max = SINGLE_COLUMN_MAX): T[][] {
  if (rows.length <= max) return [rows.slice()];
  const half = Math.ceil(rows.length / 2);
  return [rows.slice(0, half), rows.slice(half)];
}

/** Pages for rotation when the ladder won't fit on one screen. Always at least one page. */
export function paginate<T>(rows: readonly T[], size = PAGE_SIZE): T[][] {
  if (rows.length === 0) return [[]];
  const pages: T[][] = [];
  for (let i = 0; i < rows.length; i += size) pages.push(rows.slice(i, i + size));
  return pages;
}

/** Soonest deadline first, capped. */
export function barChallenges(
  open: readonly OpenChallengeRaw[],
  now: Date,
  limit = CHALLENGE_LIMIT,
): BarChallenge[] {
  return [...open]
    .sort((a, b) => Date.parse(a.playBy) - Date.parse(b.playBy))
    .slice(0, limit)
    .map((c) => ({
      id: c.id,
      challenger: c.challengerName,
      opponent: c.opponentName,
      daysLeft: deadlineText(c.playBy, now),
    }));
}

/** Latest confirmed/conceded results, capped. Input is expected newest first. */
export function barResults(rows: readonly ResultRaw[], limit = RESULT_LIMIT): BarResult[] {
  return rows
    .filter((r) => r.status === "confirmed" || r.status === "conceded")
    .slice(0, limit)
    .map((raw) => {
      const r = toResultRow(raw);
      return {
        id: r.id,
        winner: r.winnerName,
        loser: r.loserName,
        score: `${r.winnerFrames}–${r.loserFrames}`,
        playedOn: r.playedOn,
      };
    });
}

export function barPrizes(standings: Standings): BarPrize[] {
  const pick = (title: string, list: Standings[keyof Standings]): BarPrize => ({
    title,
    leader: list[0]?.name ?? null,
    detail: list[0]?.detail ?? null,
  });
  return [
    pick("Top of the ladder", standings.top),
    pick("Most improved", standings.mostImproved),
    pick("Heroic fail", standings.heroicFail),
  ];
}

export function buildBarData(input: {
  rows: readonly BoardRow[];
  open: readonly OpenChallengeRaw[];
  results: readonly ResultRaw[];
  standings: Standings;
  window: Pick<CycleWindow, "provisional">;
  now: Date;
}): BarData {
  return {
    ladder: barLadder(input.rows),
    challenges: barChallenges(input.open, input.now),
    results: barResults(input.results),
    prizes: barPrizes(input.standings),
    provisional: input.window.provisional,
  };
}

/** "18:05" in London. */
export function updatedAtText(at: number | Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(at);
}
