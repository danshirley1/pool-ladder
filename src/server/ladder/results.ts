import { PROVISIONAL } from "@/lib/provisional";
import { formatPlayedOn } from "./matches";

/** Public results list. Pure: no server-only imports. */

export const RESULT_FILTERS = ["all", "confirmed", "waiting", "disputed"] as const;
export type ResultFilter = (typeof RESULT_FILTERS)[number];
export type ResultStatus = "pending" | "confirmed" | "conceded" | "disputed" | "void";

export const FILTER_LABEL: Record<ResultFilter, string> = {
  all: "All",
  confirmed: "Confirmed",
  waiting: "Waiting",
  disputed: "Disputed",
};

/** `?status=` → filter. Arrays use the first value; anything unknown is "all". */
export function parseResultFilter(raw: string | string[] | undefined | null): ResultFilter {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return (RESULT_FILTERS as readonly string[]).includes(v ?? "") ? (v as ResultFilter) : "all";
}

/** DB statuses for a filter. Void is never shown publicly; conceded counts as confirmed. */
export function statusesFor(filter: ResultFilter): ResultStatus[] {
  switch (filter) {
    case "confirmed":
      return ["confirmed", "conceded"];
    case "waiting":
      return ["pending"];
    case "disputed":
      return ["disputed"];
    default:
      return ["pending", "confirmed", "conceded", "disputed"];
  }
}

/** Keyset cursor: newest-first by (played_at, id), so equal timestamps don't skip rows. */
export type ResultCursor = { playedAt: string; id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeCursor(c: ResultCursor): string {
  return `${new Date(c.playedAt).toISOString()}~${c.id}`;
}

/** `?before=` → cursor, or null if missing/malformed (then the first page is shown). */
export function parseCursor(raw: string | string[] | undefined | null): ResultCursor | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v) return null;
  const [at, id, extra] = v.split("~");
  if (extra !== undefined || !at || !id || !UUID.test(id)) return null;
  const d = new Date(at);
  if (Number.isNaN(d.getTime()) || d.toISOString() !== at) return null;
  return { playedAt: at, id: id.toLowerCase() };
}

/** A result as read on the server (display columns only, no user ids). */
export type ResultRaw = {
  id: string;
  status: ResultStatus;
  playedAt: string;
  rules: "epa" | "international";
  winnerId: string;
  challengerId: string;
  opponentId: string;
  challengerFrames: number;
  opponentFrames: number;
  challengerName: string;
  opponentName: string;
  /** Winner's recorded move for this match, if any (from ladder_events). */
  winnerMove: { from: number | null; to: number } | null;
};

export type ResultRow = {
  id: string;
  playedOn: string;
  winnerName: string;
  loserName: string;
  winnerFrames: number;
  loserFrames: number;
  rules: string;
  status: ResultStatus;
  statusLabel: string;
  tone: "confirmed" | "waiting" | "disputed" | "void";
  /** e.g. "Ann moved up from #5 to #3"; confirmed/conceded only. */
  movement: string | null;
};

const STATUS: Record<ResultStatus, { label: string; tone: ResultRow["tone"] }> = {
  confirmed: { label: "Confirmed", tone: "confirmed" },
  conceded: { label: "Conceded (not confirmed in time)", tone: "confirmed" },
  pending: { label: "Waiting for confirmation", tone: "waiting" },
  disputed: { label: "Disputed", tone: "disputed" },
  // Staff list only; public results never include void (statusesFor).
  void: { label: "Void", tone: "void" },
};

export function toResultRow(r: ResultRaw): ResultRow {
  const challengerWon = r.winnerId === r.challengerId;
  const winnerName = challengerWon ? r.challengerName : r.opponentName;
  const s = STATUS[r.status];
  const settled = r.status === "confirmed" || r.status === "conceded";
  const move = r.winnerMove;
  const movement =
    settled && move && move.from !== null && move.from !== move.to
      ? `${winnerName} moved ${move.to < move.from ? "up" : "down"} from #${move.from} to #${move.to}`
      : null;

  return {
    id: r.id,
    playedOn: formatPlayedOn(r.playedAt),
    winnerName,
    loserName: challengerWon ? r.opponentName : r.challengerName,
    winnerFrames: challengerWon ? r.challengerFrames : r.opponentFrames,
    loserFrames: challengerWon ? r.opponentFrames : r.challengerFrames,
    rules: r.rules === "epa" ? "EPA" : "International",
    status: r.status,
    statusLabel: s.label,
    tone: s.tone,
    movement,
  };
}

/** Link to a results page, keeping the filter. */
export function resultsHref(filter: ResultFilter, before?: ResultCursor | null): string {
  const p = new URLSearchParams();
  if (filter !== "all") p.set("status", filter);
  if (before) p.set("before", encodeCursor(before));
  const q = p.toString();
  return q ? `/results?${q}` : "/results";
}

/** A disputed result as shown publicly: no names, no scores (OPEN_QUESTIONS #15). */
export type RedactedResultRow = {
  id: string;
  redacted: true;
  title: string;
  playedOn: string;
  status: "disputed";
  statusLabel: string;
  tone: "disputed";
};

export type PublicResultRow = (ResultRow & { redacted: false }) | RedactedResultRow;

/**
 * For the public /results page. Disputed results are redacted when
 * `redactDisputed` (PROVISIONAL.publicResultsRedactDisputed); everything else
 * is the normal row. /matches and /staff/results keep full details.
 */
export function toPublicResultRow(
  r: ResultRaw,
  redactDisputed: boolean = PROVISIONAL.publicResultsRedactDisputed,
): PublicResultRow {
  if (redactDisputed && r.status === "disputed") {
    return {
      id: r.id,
      redacted: true,
      title: "A disputed result",
      playedOn: formatPlayedOn(r.playedAt),
      status: "disputed",
      statusLabel: "Disputed",
      tone: "disputed",
    };
  }
  return { ...toResultRow(r), redacted: false };
}
