"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { requireActor } from "@/server/auth/resolve-actor";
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
    const actor = await requireActor();
    // The service checks the actor is the non-reporting player (or staff).
    await run(createAdminClient(), actor, id);
  } catch (e) {
    if (!(e instanceof LadderError) && !(e instanceof z.ZodError)) {
      console.error(`[matches] ${notice} failed`, e);
    }
    return { error: ladderErrorMessage(e) };
  }
  revalidatePath("/matches");
  revalidatePath("/");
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
