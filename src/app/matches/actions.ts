"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { requirePlayerAction } from "@/server/auth/resolve-actor";
import { LadderError, ladderErrorMessage } from "@/server/ladder/errors";
import { confirmResult, disputeResult } from "@/server/ladder/service";

export type MatchActionState = { error: string | null };

const matchId = z.uuid("That match couldn't be found");

async function respond(
  formData: FormData,
  run: typeof confirmResult,
  notice: "result_confirmed" | "result_disputed",
): Promise<MatchActionState> {
  try {
    const id = matchId.parse(formData.get("matchId"));
    // Always as the user's own player (even if they're also staff), so the
    // service's "not the reporter, and in this match" checks apply.
    const actor = await requirePlayerAction();
    await run(createAdminClient(), actor, id);
  } catch (e) {
    if (!(e instanceof LadderError) && !(e instanceof z.ZodError)) {
      console.error(`[matches] ${notice} failed`, e);
    }
    return { error: ladderErrorMessage(e) };
  }
  revalidatePath("/matches");
  revalidatePath("/board");
  redirect(`/matches?notice=${notice}`);
}

export async function confirmMatch(
  _prev: MatchActionState,
  formData: FormData,
): Promise<MatchActionState> {
  return respond(formData, confirmResult, "result_confirmed");
}

export async function disputeMatch(
  _prev: MatchActionState,
  formData: FormData,
): Promise<MatchActionState> {
  return respond(formData, disputeResult, "result_disputed");
}
