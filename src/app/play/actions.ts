"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { requirePlayerAction } from "@/server/auth/resolve-actor";
import { LadderError, ladderErrorMessage } from "@/server/ladder/errors";
import { confirmInvite, createInvite, revokeInvite } from "@/server/ladder/play";

export type PlayState = { error: string | null };

function logUnexpected(where: string, e: unknown) {
  if (!(e instanceof LadderError) && !(e instanceof z.ZodError)) console.error(where, e);
}

const token = (formData: FormData) => String(formData.get("token") ?? "").slice(0, 1000);

/** Inviter picks a partner → their QR screen. */
export async function createInviteAction(_prev: PlayState, formData: FormData): Promise<PlayState> {
  let t: string;
  try {
    const actor = await requirePlayerAction();
    const created = await createInvite(
      createAdminClient(),
      actor,
      String(formData.get("partnerId") ?? ""),
      formData.get("table"),
    );
    t = created.token;
  } catch (e) {
    logUnexpected("[play] createInvite failed", e);
    return { error: ladderErrorMessage(e) };
  }
  redirect(`/play/invite/${encodeURIComponent(t)}`);
}

/** Inviter cancels (best-effort). */
export async function cancelInviteAction(formData: FormData): Promise<void> {
  const actor = await requirePlayerAction().catch(() => null);
  if (actor) revokeInvite(actor, token(formData), "inviter");
  redirect("/play?notice=cancelled");
}

/** Partner confirms → Game on. */
export async function confirmInviteAction(
  _prev: PlayState,
  formData: FormData,
): Promise<PlayState> {
  const t = token(formData);
  try {
    const actor = await requirePlayerAction();
    await confirmInvite(createAdminClient(), actor, t);
  } catch (e) {
    logUnexpected("[play] confirmInvite failed", e);
    return { error: ladderErrorMessage(e) };
  }
  revalidatePath("/board");
  revalidatePath("/matches");
  redirect(`/play/confirm/${encodeURIComponent(t)}`);
}

/** Partner declines (best-effort; the inviter's screen shows it as cancelled). */
export async function declineInviteAction(formData: FormData): Promise<void> {
  const actor = await requirePlayerAction().catch(() => null);
  if (actor) revokeInvite(actor, token(formData), "partner");
  redirect("/play?notice=declined");
}
