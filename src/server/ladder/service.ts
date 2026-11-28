import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { applyResult, canChallenge, type Board, type Move } from "@/lib/ladder/ladder";
import { LADDER_RULES } from "@/lib/ladder/rules";
import type { Database } from "@/lib/supabase/database.types";

type Admin = SupabaseClient<Database>;
type MatchRow = Database["public"]["Tables"]["matches"]["Row"];

/** Who is acting. Resolved from the auth session by the caller. */
export type Actor =
  { kind: "staff"; userId: string } | { kind: "player"; userId: string; playerId: string };

export class LadderError extends Error {
  constructor(
    public code:
      "forbidden" | "not_found" | "invalid" | "too_far_apart" | "not_open" | "stale_board",
    message: string,
  ) {
    super(message);
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY_MS);

function fail(error: { message: string } | null): void {
  if (!error) return;
  if (error.message.includes("stale_board")) throw new LadderError("stale_board", error.message);
  if (error.message.includes("match_not_open")) throw new LadderError("not_open", error.message);
  if (error.message.includes("match_not_found")) throw new LadderError("not_found", error.message);
  throw new Error(error.message);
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
  const { data, error } = await db.from("players").select("id, kind, user_id").in("id", ids);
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

export const reportResultInput = z
  .object({
    playerAId: z.uuid(),
    playerBId: z.uuid(),
    winnerId: z.uuid(),
    playerAFrames: z.int().min(0).max(99),
    playerBFrames: z.int().min(0).max(99),
    rules: z.enum(["epa", "international"]),
    playedAt: z.coerce.date(),
  })
  .refine((v) => v.playerAId !== v.playerBId, "Pick two different players")
  .refine(
    (v) => v.winnerId === v.playerAId || v.winnerId === v.playerBId,
    "Winner must be one of the players",
  )
  .refine(
    (v) =>
      v.winnerId === v.playerAId
        ? v.playerAFrames > v.playerBFrames
        : v.playerBFrames > v.playerAFrames,
    "Winner must have more frames",
  );

export type ReportResultInput = z.infer<typeof reportResultInput>;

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

  const board = await getBoard(db);
  const posA = board.indexOf(input.playerAId);
  const posB = board.indexOf(input.playerBId);
  if (posA === -1 || posB === -1) throw new LadderError("not_found", "Player not on the board");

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
  if (!openChallenge && !canChallenge(board, challengerId, opponentId)) {
    throw new LadderError(
      "too_far_apart",
      `Players must be within ${LADDER_RULES.maxChallengeGap} places of each other`,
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

/** Staff throw a result out (e.g. after a dispute). Nobody moves. */
export async function voidResult(db: Admin, actor: Actor, matchId: string) {
  if (actor.kind !== "staff") throw new LadderError("forbidden", "Staff only");
  await resolve(db, await getMatch(db, matchId), "void");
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
