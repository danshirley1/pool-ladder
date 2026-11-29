import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyResult, canChallenge, type Board, type Move } from "@/lib/ladder/ladder";
import { LADDER_RULES } from "@/lib/ladder/rules";
import type { Database } from "@/lib/supabase/database.types";
import { ALREADY_ON_LADDER, fail, isUniqueViolation, LadderError } from "./errors";
import { inactiveReportError, reportResultInput, type ReportResultInput } from "./report";
import {
  LATER_RESULTS_MESSAGE,
  liveMatchGroup,
  reverseBoard,
  StaleBoardError,
  type MatchEvent,
} from "./revise";

export { LadderError } from "./errors";
export { reportResultInput, type ReportResultInput } from "./report";

type Admin = SupabaseClient<Database>;
type MatchRow = Database["public"]["Tables"]["matches"]["Row"];

/** Who is acting. Resolved from the auth session by the caller. */
export type Actor =
  { kind: "staff"; userId: string } | { kind: "player"; userId: string; playerId: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS);

/** Board order plus who's inactive, for the challenge-window check. */
async function getBoardWithActive(db: Admin): Promise<{ board: Board; inactive: Set<string> }> {
  const { data, error } = await db.from("players").select("id, active").order("position");
  fail(error);
  const rows = data ?? [];
  return {
    board: rows.map((p) => p.id),
    inactive: new Set(rows.filter((p) => !p.active).map((p) => p.id)),
  };
}

export async function getBoard(db: Admin): Promise<Board> {
  const { data, error } = await db.from("players").select("id").order("position");
  fail(error);
  return (data ?? []).map((p) => p.id);
}

async function getMatch(db: Admin, matchId: string): Promise<MatchRow> {
  const { data, error } = await db.from("matches").select("*").eq("id", matchId).maybeSingle();
  fail(error);
  if (!data) throw new LadderError("not_found", "Match not found");
  return data;
}

async function getPlayers(db: Admin, ids: string[]) {
  const { data, error } = await db
    .from("players")
    .select("id, kind, user_id, active")
    .in("id", ids);
  fail(error);
  return new Map((data ?? []).map((p) => [p.id, p]));
}

/** New players join at the foot. */
export async function joinLadder(
  db: Admin,
  input: { displayName: string } & ({ kind: "self"; userId: string } | { kind: "managed" }),
): Promise<string> {
  const { data, error } = await db.rpc("join_ladder", {
    p_display_name: input.displayName.trim(),
    p_kind: input.kind,
    p_user_id: input.kind === "self" ? input.userId : undefined,
  });
  // A concurrent second join hits players.user_id unique.
  if (isUniqueViolation(error, "user_id")) throw new LadderError("invalid", ALREADY_ON_LADDER);
  fail(error);
  return data as string;
}

/**
 * Resolve a match against the current board, retrying if another change
 * landed between reading the board and writing.
 */
async function resolve(
  db: Admin,
  match: Pick<MatchRow, "id" | "winner_id" | "challenger_id" | "opponent_id">,
  status: "confirmed" | "conceded" | "void",
) {
  for (let attempt = 0; attempt < 3; attempt++) {
    let moves: Move[] = [];
    if (status !== "void") {
      const loserId =
        match.winner_id === match.challenger_id ? match.opponent_id : match.challenger_id;
      moves = applyResult(await getBoard(db), { winnerId: match.winner_id, loserId }).moves;
    }
    const { error } = await db.rpc("resolve_match", {
      p_match_id: match.id,
      p_status: status,
      p_moves: moves,
    });
    if (!error) return;
    if (!error.message.includes("stale_board")) fail(error);
  }
  throw new LadderError("stale_board", "Ladder kept changing; try again");
}

/**
 * Report a played match. Staff results apply immediately. A self-serve
 * reporter's result waits for the opponent (self-serve: email + reminders,
 * concedes after confirmDays) or for staff (managed opponent).
 */
export async function reportResult(
  db: Admin,
  actor: Actor,
  raw: ReportResultInput,
  now = new Date(),
): Promise<{ matchId: string; status: "pending" | "confirmed" }> {
  const input = reportResultInput.parse(raw);
  if (input.playedAt > now) throw new LadderError("invalid", "Match can't be in the future");
  if (actor.kind === "player" && ![input.playerAId, input.playerBId].includes(actor.playerId)) {
    throw new LadderError("forbidden", "You can only report your own matches");
  }

  const { board, inactive } = await getBoardWithActive(db);
  const posA = board.indexOf(input.playerAId);
  const posB = board.indexOf(input.playerBId);
  if (posA === -1 || posB === -1) throw new LadderError("not_found", "Player not on the board");
  if (actor.kind === "player") {
    const pair = await getPlayers(db, [input.playerAId, input.playerBId]);
    const inactive = inactiveReportError(
      "player",
      [...pair.values()].map((p) => ({
        id: p.id,
        active: p.active,
        isMe: p.id === actor.playerId,
      })),
    );
    if (inactive) throw new LadderError("forbidden", inactive);
  }

  // Challenger is the lower-placed player.
  const [challengerId, opponentId] =
    posA > posB ? [input.playerAId, input.playerBId] : [input.playerBId, input.playerAId];
  const [challengerFrames, opponentFrames] =
    challengerId === input.playerAId
      ? [input.playerAFrames, input.playerBFrames]
      : [input.playerBFrames, input.playerAFrames];

  const { data: openChallenge } = await db
    .from("challenges")
    .select("id")
    .eq("status", "open")
    .or(
      `and(challenger_id.eq.${challengerId},opponent_id.eq.${opponentId}),and(challenger_id.eq.${opponentId},opponent_id.eq.${challengerId})`,
    )
    .maybeSingle();
  if (
    !openChallenge &&
    !canChallenge(board, challengerId, opponentId, undefined, {
      isActive: (id) => !inactive.has(id),
    })
  ) {
    throw new LadderError(
      "too_far_apart",
      `Players must be within ${LADDER_RULES.maxChallengeGap} places of each other`,
    );
  }

  // One unresolved result per pair: a resubmit or second report would
  // otherwise create two pending matches that could both be confirmed.
  const { data: waiting, error: waitingErr } = await db
    .from("matches")
    .select("id")
    .in("status", ["pending", "disputed"])
    .or(
      `and(challenger_id.eq.${challengerId},opponent_id.eq.${opponentId}),and(challenger_id.eq.${opponentId},opponent_id.eq.${challengerId})`,
    )
    .limit(1);
  fail(waitingErr);
  if (waiting && waiting.length > 0) {
    throw new LadderError(
      "invalid",
      "A result for these two players is already waiting to be confirmed",
    );
  }

  const isStaff = actor.kind === "staff";
  const { data: match, error } = await db
    .from("matches")
    .insert({
      challenge_id: openChallenge?.id ?? null,
      challenger_id: challengerId,
      opponent_id: opponentId,
      winner_id: input.winnerId,
      challenger_frames: challengerFrames,
      opponent_frames: opponentFrames,
      rules: input.rules,
      played_at: input.playedAt.toISOString(),
      reported_by_user: actor.userId,
      reported_by_staff: isStaff,
      confirm_by: addDays(now, LADDER_RULES.confirmDays).toISOString(),
    })
    .select("*")
    .single();
  fail(error);

  if (isStaff) {
    await resolve(db, match!, "confirmed");
    return { matchId: match!.id, status: "confirmed" };
  }

  const otherId = actor.playerId === challengerId ? opponentId : challengerId;
  const other = (await getPlayers(db, [otherId])).get(otherId)!;
  if (other.kind === "self") {
    const { error: nErr } = await db.from("notifications").insert([
      {
        player_id: otherId,
        kind: "result_confirm_request",
        match_id: match!.id,
        send_after: now.toISOString(),
      },
      ...LADDER_RULES.confirmReminderDays.map((d) => ({
        player_id: otherId,
        kind: "result_confirm_reminder" as const,
        match_id: match!.id,
        send_after: addDays(now, d).toISOString(),
      })),
    ]);
    fail(nErr);
  }
  return { matchId: match!.id, status: "pending" };
}

/** The opponent of a self-serve report, or staff. Never the reporter. */
async function assertCanRespond(db: Admin, actor: Actor, match: MatchRow) {
  if (actor.kind === "staff") return;
  if (match.reported_by_staff || match.reported_by_user === actor.userId) {
    throw new LadderError("forbidden", "You can't confirm a result you reported");
  }
  if (![match.challenger_id, match.opponent_id].includes(actor.playerId)) {
    throw new LadderError("forbidden", "Not your match");
  }
}

export async function confirmResult(db: Admin, actor: Actor, matchId: string) {
  const match = await getMatch(db, matchId);
  await assertCanRespond(db, actor, match);
  if (match.status !== "pending" && !(match.status === "disputed" && actor.kind === "staff")) {
    throw new LadderError("not_open", "This result is already settled");
  }
  await resolve(db, match, "confirmed");
}

export async function disputeResult(db: Admin, actor: Actor, matchId: string) {
  const match = await getMatch(db, matchId);
  await assertCanRespond(db, actor, match);
  if (match.status !== "pending")
    throw new LadderError("not_open", "This result is already settled");
  const { error } = await db
    .from("matches")
    .update({ status: "disputed" })
    .eq("id", matchId)
    .eq("status", "pending");
  fail(error);
  const { error: nErr } = await db
    .from("notifications")
    .delete()
    .eq("match_id", matchId)
    .is("sent_at", null);
  fail(nErr);
}

/**
 * Staff throw a result out. Pending/disputed: closed via resolve_match, nobody moves. Confirmed/
 * conceded: the ladder moves are reversed (most recent settled result only).
 */
export async function voidResult(db: Admin, actor: Actor, matchId: string) {
  if (actor.kind !== "staff") throw new LadderError("forbidden", "Staff only");
  const match = await getMatch(db, matchId);
  if (match.status === "confirmed" || match.status === "conceded") {
    await reviseSettledWith(supabaseReviseStore(db), match, { void: true });
    return;
  }
  await resolve(db, match, "void");
}

/**
 * Staff correct a settled result (winner, frames, rules, date), or bring back a voided one. The
 * players can't change. The old moves are reversed and the corrected result applied against that
 * board. A void has no live moves, so adjusting it confirms it and applies it to the current board.
 */
export async function adjustResult(
  db: Admin,
  actor: Actor,
  matchId: string,
  input: ReportResultInput,
) {
  if (actor.kind !== "staff") throw new LadderError("forbidden", "Staff only");
  const match = await getMatch(db, matchId);
  if (!adjustableStatus(match.status)) {
    throw new LadderError("not_open", "Only confirmed or void results can be adjusted");
  }
  if (input.playerAId !== match.challenger_id || input.playerBId !== match.opponent_id) {
    throw new LadderError("invalid", "The players in a result can't be changed");
  }
  await reviseSettledWith(supabaseReviseStore(db), match, {
    void: false,
    winnerId: input.winnerId,
    challengerFrames: input.playerAFrames,
    opponentFrames: input.playerBFrames,
    rules: input.rules,
    playedAt: input.playedAt,
  });
}

/** Statuses staff can adjust: settled results, and voids (which come back as confirmed). */
export function adjustableStatus(status: string): boolean {
  return status === "confirmed" || status === "conceded" || status === "void";
}

export type ReviseChange =
  | { void: true }
  | {
      void: false;
      winnerId: string;
      challengerFrames: number;
      opponentFrames: number;
      rules: "epa" | "international";
      playedAt: Date;
    };

/** What revising a settled result needs; Supabase in production, a fake in tests. */
export type ReviseStore = {
  boardRows(): Promise<{ id: string; position: number }[]>;
  matchEvents(matchId: string): Promise<MatchEvent[]>;
  revise(args: {
    matchId: string;
    change: ReviseChange;
    moves: Move[];
  }): Promise<{ error: { message: string; code?: string } | null }>;
};

function supabaseReviseStore(db: Admin): ReviseStore {
  return {
    async boardRows() {
      const { data, error } = await db.from("players").select("id, position").order("position");
      fail(error);
      return data ?? [];
    },
    async matchEvents(matchId) {
      const { data, error } = await db
        .from("ladder_events")
        .select("id, match_id, player_id, from_position, to_position, reason, created_at")
        .eq("match_id", matchId)
        .in("reason", ["match", "staff_edit"]);
      fail(error);
      return (data ?? []).map((e) => ({
        id: e.id,
        matchId: e.match_id as string,
        playerId: e.player_id,
        from: e.from_position,
        to: e.to_position,
        reason: e.reason as MatchEvent["reason"],
        createdAt: e.created_at,
      }));
    },
    async revise({ matchId, change, moves }) {
      const { error } = await db.rpc(
        "revise_settled_match",
        change.void
          ? { p_match_id: matchId, p_void: true }
          : {
              p_match_id: matchId,
              p_void: false,
              p_winner_id: change.winnerId,
              p_challenger_frames: change.challengerFrames,
              p_opponent_frames: change.opponentFrames,
              p_rules: change.rules,
              p_played_at: change.playedAt.toISOString(),
              p_moves: moves,
            },
      );
      return { error };
    },
  };
}

const REVISE_ERRORS: [string, LadderError["code"], string][] = [
  ["later_results_applied", "not_open", LATER_RESULTS_MESSAGE],
  ["match_not_settled", "not_open", "Only confirmed or void results can be changed here"],
  ["invalid_result", "invalid", "Winner must have more frames"],
];

/**
 * Void or adjust a settled match: reverse its live moves, then (adjust) apply the corrected result
 * against that board, in one SQL transaction. Retries if the board changes in between.
 */
export async function reviseSettledWith(
  store: ReviseStore,
  match: Pick<MatchRow, "id" | "challenger_id" | "opponent_id">,
  change: ReviseChange,
) {
  for (let attempt = 0; attempt < 3; attempt++) {
    let moves: Move[] = [];
    if (!change.void) {
      const [rows, events] = await Promise.all([store.boardRows(), store.matchEvents(match.id)]);
      let board: Board;
      try {
        board = reverseBoard(rows, liveMatchGroup(events));
      } catch (e) {
        if (e instanceof StaleBoardError) continue;
        throw e;
      }
      const loserId =
        change.winnerId === match.challenger_id ? match.opponent_id : match.challenger_id;
      moves = applyResult(board, { winnerId: change.winnerId, loserId }).moves;
    }
    const { error } = await store.revise({ matchId: match.id, change, moves });
    if (!error) return;
    if (error.message.includes("stale_board")) continue;
    for (const [marker, code, message] of REVISE_ERRORS) {
      if (error.message.includes(marker)) {
        throw Object.assign(new LadderError(code, message), { cause: error });
      }
    }
    fail(error);
  }
  throw new LadderError("stale_board", "Ladder kept changing; try again");
}

/** Staff add a managed player (no login of their own); they join at the foot. */
export async function addManagedPlayer(db: Admin, actor: Actor, displayName: string) {
  if (actor.kind !== "staff") throw new LadderError("forbidden", "Staff only");
  return joinLadder(db, { kind: "managed", displayName });
}

/**
 * Staff mark a player active/inactive. Inactive players keep their position
 * (they still count as a place for challenge windows) but are hidden from the
 * board and can't be challenged. Removing a player entirely needs a migration
 * (OPEN_QUESTIONS #4).
 */
export async function setPlayerActive(db: Admin, actor: Actor, playerId: string, active: boolean) {
  if (actor.kind !== "staff") throw new LadderError("forbidden", "Staff only");
  const { data, error } = await db
    .from("players")
    .update({ active })
    .eq("id", playerId)
    .select("id")
    .maybeSingle();
  fail(error);
  if (!data) throw new LadderError("not_found", "Player not found");
}

/**
 * Pending results past their deadline concede (count as accepted) when the
 * opponent is self-serve. Managed opponents wait for staff.
 */
export async function concedeExpired(db: Admin, now = new Date()): Promise<number> {
  const { data, error } = await db
    .from("matches")
    .select("*")
    .eq("status", "pending")
    .eq("reported_by_staff", false)
    .lte("confirm_by", now.toISOString())
    .order("played_at");
  fail(error);
  let conceded = 0;
  for (const match of data ?? []) {
    const players = await getPlayers(db, [match.challenger_id, match.opponent_id]);
    const respondent = [...players.values()].find((p) => p.user_id !== match.reported_by_user);
    if (respondent?.kind !== "self") continue;
    try {
      await resolve(db, match, "conceded");
      await db.from("notifications").insert({
        player_id: respondent.id,
        kind: "result_auto_conceded",
        match_id: match.id,
        send_after: now.toISOString(),
      });
      conceded++;
    } catch (e) {
      if (!(e instanceof LadderError && e.code === "not_open")) throw e;
    }
  }
  return conceded;
}
