"use server";

import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { requireActor } from "@/server/auth/resolve-actor";
import { LadderError, ladderErrorMessage } from "@/server/ladder/errors";
import { parseReportForm } from "@/server/ladder/report";
import { reportResult } from "@/server/ladder/service";

export type ReportState = { error: string | null; values?: Record<string, string> };

const FIELDS = ["opponentId", "winner", "myFrames", "opponentFrames", "rules", "playedOn"];

export async function reportAction(_prev: ReportState, formData: FormData): Promise<ReportState> {
  // Echo back what was typed so the form keeps it after an error.
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "")]));

  try {
    const actor = await requireActor();
    if (actor.kind !== "player") {
      return { error: "Staff results are entered from the staff screen", values };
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
