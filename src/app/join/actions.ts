"use server";

import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { ALREADY_ON_LADDER, LadderError, ladderErrorMessage } from "@/server/ladder/errors";
import { parseJoinInput } from "@/server/ladder/join";
import { joinLadder } from "@/server/ladder/service";
import { currentUserAndPlayer } from "./current";

export type JoinState = { error: string | null };

export async function joinAction(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const parsed = parseJoinInput({ displayName: formData.get("displayName") });
  if (!parsed.success) return { error: ladderErrorMessage(parsed.error) };

  // redirect() throws, so decide inside the try and redirect after it.
  let outcome: "login" | "already" | "joined";
  try {
    const { user, playerId } = await currentUserAndPlayer();
    if (!user) {
      outcome = "login";
    } else if (playerId) {
      outcome = "already";
    } else {
      await joinLadder(createAdminClient(), {
        kind: "self",
        userId: user.id,
        displayName: parsed.data.displayName,
      });
      outcome = "joined";
    }
  } catch (e) {
    // A concurrent double submit loses the players.user_id race: they're on the ladder.
    if (e instanceof LadderError && e.message === ALREADY_ON_LADDER) {
      outcome = "already";
    } else {
      if (!(e instanceof LadderError) && !(e instanceof ZodError)) {
        console.error("[join] joinLadder failed", e);
      }
      return { error: ladderErrorMessage(e) };
    }
  }

  if (outcome === "login") redirect("/login?next=/join");
  redirect(outcome === "already" ? "/?notice=already_on_ladder" : "/?notice=joined");
}
