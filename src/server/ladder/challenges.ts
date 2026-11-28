import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/lib/supabase/database.types";
import { challengeDates, challengeEligibility } from "./challenge-rules";
import { fail, isUniqueViolation, LadderError } from "./errors";
import { getBoardRows } from "./queries";
import type { Actor } from "./service";

type Admin = SupabaseClient<Database>;

const challengeIdSchema = z.uuid("That challenge couldn't be found");
const playerIdSchema = z.uuid("That player couldn't be found");

/**
 * A player challenges someone up to maxChallengeGap places above them.
 * Queues notifications for a self-serve opponent (managed opponents get none:
 * staff pass it on). Returns the new challenge id.
 *
 * Not atomic: the board read and insert aren't one transaction. The
 * challenges_one_open_per_pair unique index stops duplicate open challenges;
 * a board change between read and insert could let a just-out-of-range
 * challenge through (needs a DB function to close, i.e. a migration).
 */
export async function issueChallenge(
  db: Admin,
  actor: Actor,
  rawOpponentId: string,
  now = new Date(),
): Promise<string> {
  if (actor.kind !== "player") {
    throw new LadderError("forbidden", "Only players on the ladder can issue challenges");
  }
  const opponentId = playerIdSchema.parse(rawOpponentId);

  const rows = await getBoardRows(db);
  const ok = challengeEligibility(rows, actor.playerId, opponentId);
  if (!ok.ok) throw new LadderError(ok.code, ok.message);

  const { playBy, reminders } = challengeDates(now);
  const { data, error } = await db
    .from("challenges")
    .insert({
      challenger_id: actor.playerId,
      opponent_id: opponentId,
      play_by: playBy.toISOString(),
      issued_at: now.toISOString(),
    })
    .select("id")
    .single();
  if (isUniqueViolation(error)) {
    throw new LadderError("invalid", "There's already an open challenge between you two");
  }
  fail(error);
  const challengeId = data!.id;

  const opponent = rows.find((r) => r.playerId === opponentId)!;
  if (!opponent.managed) {
    const { error: nErr } = await db.from("notifications").insert([
      {
        player_id: opponentId,
        kind: "challenge_received" as const,
        challenge_id: challengeId,
        send_after: now.toISOString(),
      },
      ...reminders.map((at) => ({
        player_id: opponentId,
        kind: "challenge_reminder" as const,
        challenge_id: challengeId,
        send_after: at.toISOString(),
      })),
    ]);
    fail(nErr);
  }
  return challengeId;
}

/**
 * The challenger (or staff) withdraws an open challenge.
 *
 * Unsent reminder rows are left in place on purpose: the notification sender
 * (pl-16) must check the challenge is still 'open' before sending a
 * challenge_* notification, and skip it otherwise.
 */
export async function withdrawChallenge(
  db: Admin,
  actor: Actor,
  rawChallengeId: string,
  now = new Date(),
): Promise<void> {
  const challengeId = challengeIdSchema.parse(rawChallengeId);
  const { data: challenge, error } = await db
    .from("challenges")
    .select("id, challenger_id, status")
    .eq("id", challengeId)
    .maybeSingle();
  fail(error);
  if (!challenge) throw new LadderError("not_found", "That challenge couldn't be found");
  if (actor.kind === "player" && challenge.challenger_id !== actor.playerId) {
    throw new LadderError("forbidden", "Only the player who issued a challenge can withdraw it");
  }
  if (challenge.status !== "open") {
    throw new LadderError("not_open", "That challenge is already closed");
  }

  const { data: updated, error: uErr } = await db
    .from("challenges")
    .update({ status: "withdrawn", closed_at: now.toISOString() })
    .eq("id", challengeId)
    .eq("status", "open")
    .select("id")
    .maybeSingle();
  fail(uErr);
  if (!updated) throw new LadderError("not_open", "That challenge is already closed");
}
