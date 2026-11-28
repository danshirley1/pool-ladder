"use server";

import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { requireActor } from "@/server/auth/resolve-actor";
import { LadderError, ladderErrorMessage } from "@/server/ladder/errors";
import { parseReportForm } from "@/server/ladder/report";
import { reportResult, type Actor } from "@/server/ladder/service";
import { currentUserAndPlayer } from "../join/current";

export type ReportState = { error: string | null; values?: Record<string, string> };

const FIELDS = ["opponentId", "winner", "myFrames", "opponentFrames", "rules", "playedOn"];

export async function reportAction(_prev: ReportState, formData: FormData): Promise<ReportState> {
  // Echo back what was typed so the form keeps it after an error.
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "")]));

  try {
    // /report always acts as a player. Staff who also play report here as their
    // player self (the result then waits for the opponent like anyone else's).
    const session = await requireActor();
    let actor: Actor & { kind: "player" };
    if (session.kind === "player") {
      actor = session;
    } else {
      const { playerId } = await currentUserAndPlayer();
      if (!playerId) {
        return { error: "Staff results are entered from the staff screen", values };
      }
      actor = { kind: "player", userId: session.userId, playerId };
    }
    // The reporting player always comes from the session, never from the form.
    const parsed = parseReportForm(formData, { myPlayerId: actor.playerId });
    if (!parsed.success) return { error: ladderErrorMessage(parsed.error), values };
    await reportResult(createAdminClient(), actor, parsed.data);
  } catch (e) {
    if (!(e instanceof LadderError) && !(e instanceof ZodError)) {
      console.error("[report] reportResult failed", e);
    }
    return { error: ladderErrorMessage(e), values };
  }
  redirect("/?notice=result_reported");
}
