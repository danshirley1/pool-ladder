import { PROVISIONAL } from "@/lib/provisional";
import { LADDER_RULES } from "./rules";

/** A board is player ids in order: index 0 is position 1. */
export type Board = readonly string[];

export type Move = { playerId: string; from: number | null; to: number };

const DAY_MS = 24 * 60 * 60 * 1000;

export function positionOf(board: Board, playerId: string): number {
  const i = board.indexOf(playerId);
  if (i === -1) throw new Error(`Player ${playerId} is not on the board`);
  return i + 1;
}

function diff(before: Board, after: Board): Move[] {
  return after.flatMap((id, i) => {
    const from = before.indexOf(id);
    return from === i ? [] : [{ playerId: id, from: from === -1 ? null : from + 1, to: i + 1 }];
  });
}

/** New players start at the foot. */
export function join(board: Board, playerId: string): { board: Board; moves: Move[] } {
  if (board.includes(playerId)) throw new Error(`Player ${playerId} is already on the board`);
  const next = [...board, playerId];
  return { board: next, moves: diff(board, next) };
}

/**
 * How many places apart two board indexes are, for the challenge window
 * (OPEN_QUESTIONS #8). With `inactiveCount`, every rung counts (index
 * distance). Otherwise only active players in between count: the distance is
 * the active players strictly between them, plus one. The two players' own
 * status doesn't matter, so staff can still enter results for inactive players.
 *
 * The single source of truth for window counting: canChallenge (results) and
 * challengeableFor / reportableOpponents (board, challenges) all use it.
 */
export function windowDistance(
  board: Board,
  a: number,
  b: number,
  isActive: (playerId: string) => boolean,
  inactiveCount: boolean,
): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (inactiveCount) return hi - lo;
  let between = 0;
  for (let i = lo + 1; i < hi; i++) if (isActive(board[i]!)) between++;
  return between + 1;
}

export type WindowOptions = {
  /** Which players are active; without it everyone is (plain index distance). */
  isActive?: (playerId: string) => boolean;
  /** Defaults to PROVISIONAL.inactiveCountInChallengeWindow. */
  inactiveCount?: boolean;
};

/** Challenges go up, at most `maxGap` places (counted by windowDistance). */
export function canChallenge(
  board: Board,
  challengerId: string,
  opponentId: string,
  maxGap: number = LADDER_RULES.maxChallengeGap,
  {
    isActive = () => true,
    inactiveCount = PROVISIONAL.inactiveCountInChallengeWindow,
  }: WindowOptions = {},
): boolean {
  const c = positionOf(board, challengerId) - 1;
  const o = positionOf(board, opponentId) - 1;
  return o < c && windowDistance(board, c, o, isActive, inactiveCount) <= maxGap;
}

/**
 * Winner takes the higher place; loser drops into the vacated rung (a swap).
 * Only moves anyone if the lower-placed player wins. Forfeits use this with
 * the challenger as winner.
 */
export function applyResult(
  board: Board,
  result: { winnerId: string; loserId: string },
): { board: Board; moves: Move[] } {
  const w = positionOf(board, result.winnerId);
  const l = positionOf(board, result.loserId);
  if (w < l) return { board, moves: [] };
  const next = [...board];
  next[l - 1] = result.winnerId;
  next[w - 1] = result.loserId;
  return { board: next, moves: diff(board, next) };
}

/**
 * Slippery ladder: places an inactive player drops per slip. Falls on a
 * gradient so the top feels it most: #1 drops `maxSlip`, the player just above
 * the foot drops 1, the foot cannot drop.
 */
export function slipPlaces(
  position: number,
  boardSize: number,
  maxSlip: number = LADDER_RULES.inactivity.maxSlip,
): number {
  const room = boardSize - position;
  if (room <= 0) return 0;
  const scaled = Math.ceil((maxSlip * room) / (boardSize - 1));
  return Math.min(room, Math.max(1, scaled));
}

/**
 * Slip each inactive player down. Processed top-first against the current
 * board; players they pass each move up one.
 */
export function applySlips(
  board: Board,
  inactiveIds: Iterable<string>,
  maxSlip: number = LADDER_RULES.inactivity.maxSlip,
): { board: Board; moves: Move[] } {
  const inactive = new Set(inactiveIds);
  const order = board.filter((id) => inactive.has(id));
  const next = [...board];
  for (const id of order) {
    const from = next.indexOf(id);
    const places = slipPlaces(from + 1, next.length, maxSlip);
    if (places === 0) continue;
    next.splice(from, 1);
    next.splice(from + places, 0, id);
  }
  return { board: next, moves: diff(board, next) };
}

/**
 * Is a slip due now? First slip after `graceDays` without a resolved match,
 * then every `periodDays` since the last slip. A match resets the clock.
 */
export function isSlipDue(
  lastMatchAt: Date | null,
  lastSlippedAt: Date | null,
  joinedAt: Date,
  now: Date,
  cfg: { graceDays: number; periodDays: number } = LADDER_RULES.inactivity,
): boolean {
  const activity = lastMatchAt ?? joinedAt;
  const sinceActivity = (now.getTime() - activity.getTime()) / DAY_MS;
  if (sinceActivity < cfg.graceDays) return false;
  if (!lastSlippedAt || lastSlippedAt < activity) return true;
  return (now.getTime() - lastSlippedAt.getTime()) / DAY_MS >= cfg.periodDays;
}

/**
 * "Most improved" baseline: the best (lowest-numbered) position held in the
 * lookback window before the cycle starts, or the start position if better.
 * Dropping on purpose just before a cycle does not lower the baseline.
 */
export function improvementBaseline(
  startPosition: number,
  lookbackPositions: readonly number[],
): number {
  return Math.min(startPosition, ...lookbackPositions);
}

/** Places climbed this cycle (positive is better). */
export function improvement(
  startPosition: number,
  endPosition: number,
  lookbackPositions: readonly number[] = [],
): number {
  return improvementBaseline(startPosition, lookbackPositions) - endPosition;
}
