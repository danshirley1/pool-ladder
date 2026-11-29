"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { requirePlayerAction } from "@/server/auth/resolve-actor";
import { issueChallenge, withdrawChallenge } from "@/server/ladder/challenges";
import { LadderError, ladderErrorMessage } from "@/server/ladder/errors";

export type ChallengeState = { error: string | null; sent: boolean };

function logUnexpected(where: string, e: unknown) {
  if (!(e instanceof LadderError) && !(e instanceof z.ZodError)) console.error(where, e);
}

/** From the board: challenge a player. Stays on the board; the client refreshes it. */
export async function issueChallengeAction(
  _prev: ChallengeState,
  formData: FormData,
): Promise<ChallengeState> {
  try {
    const actor = await requirePlayerAction();
    await issueChallenge(createAdminClient(), actor, String(formData.get("opponentId") ?? ""));
  } catch (e) {
    logUnexpected("[challenges] issueChallenge failed", e);
    return { error: ladderErrorMessage(e), sent: false };
  }
  revalidatePath("/board");
  revalidatePath("/matches");
  return { error: null, sent: true };
}

export type WithdrawState = { error: string | null };

export async function withdrawChallengeAction(
  _prev: WithdrawState,
  formData: FormData,
): Promise<WithdrawState> {
  try {
    const actor = await requirePlayerAction();
    await withdrawChallenge(createAdminClient(), actor, String(formData.get("challengeId") ?? ""));
  } catch (e) {
    logUnexpected("[challenges] withdrawChallenge failed", e);
    return { error: ladderErrorMessage(e) };
  }
  revalidatePath("/board");
  revalidatePath("/matches");
  redirect("/matches?notice=challenge_withdrawn");
}
