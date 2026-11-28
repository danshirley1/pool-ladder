"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { LadderError, ladderErrorMessage } from "@/server/ladder/errors";
import { parseReportForm } from "@/server/ladder/report";
import { confirmResult, reportResult, voidResult } from "@/server/ladder/service";
import { requireStaffAction } from "../guard";

export type StaffFormState = { error: string | null; values?: Record<string, string> };

const ENTRY_FIELDS = [
  "playerAId",
  "opponentId",
  "winner",
  "myFrames",
  "opponentFrames",
  "rules",
  "playedOn",
];
const matchId = z.uuid("That match couldn't be found");
const playerId = z.uuid("Pick player A");

function logUnexpected(where: string, e: unknown) {
  if (!(e instanceof LadderError) && !(e instanceof z.ZodError)) console.error(where, e);
}

function revalidateResults() {
  for (const p of ["/", "/results", "/matches", "/staff/results"]) revalidatePath(p);
}

/** Staff enter a result for any two players; it applies immediately. */
export async function enterResultAction(
  _prev: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  const values = Object.fromEntries(ENTRY_FIELDS.map((f) => [f, String(formData.get(f) ?? "")]));
  try {
    const actor = await requireStaffAction();
    // Player A plays the "me" side of the shared report parser.
    const a = playerId.parse(formData.get("playerAId"));
    const parsed = parseReportForm(formData, { myPlayerId: a });
    if (!parsed.success) return { error: ladderErrorMessage(parsed.error), values };
    await reportResult(createAdminClient(), actor, parsed.data);
  } catch (e) {
    logUnexpected("[staff] enter result failed", e);
    return { error: ladderErrorMessage(e), values };
  }
  revalidateResults();
  redirect("/staff/results?notice=result_entered");
}

async function settle(
  formData: FormData,
  run: typeof confirmResult,
  notice: "result_confirmed" | "result_voided",
): Promise<StaffFormState> {
  try {
    const id = matchId.parse(formData.get("matchId"));
    const actor = await requireStaffAction();
    await run(createAdminClient(), actor, id);
  } catch (e) {
    logUnexpected(`[staff] ${notice} failed`, e);
    return { error: ladderErrorMessage(e) };
  }
  revalidateResults();
  redirect(`/staff/results?notice=${notice}`);
}

export async function staffConfirmAction(
  _prev: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  return settle(formData, confirmResult, "result_confirmed");
}

export async function staffVoidAction(
  _prev: StaffFormState,
  formData: FormData,
): Promise<StaffFormState> {
  return settle(formData, voidResult, "result_voided");
}
