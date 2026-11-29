"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { LadderError, ladderErrorMessage } from "@/server/ladder/errors";
import { addManagedPlayer, setPlayerActive } from "@/server/ladder/service";
import { parseManagedPlayerInput } from "@/server/ladder/staff";
import { requireStaffAction } from "../guard";

export type AddPlayerState = { error: string | null; added: string | null };
export type ToggleState = { error: string | null };

function logUnexpected(where: string, e: unknown) {
  if (!(e instanceof LadderError) && !(e instanceof z.ZodError)) console.error(where, e);
}

export async function addPlayerAction(
  _prev: AddPlayerState,
  formData: FormData,
): Promise<AddPlayerState> {
  const parsed = parseManagedPlayerInput({ displayName: formData.get("displayName") });
  if (!parsed.success) return { error: ladderErrorMessage(parsed.error), added: null };
  try {
    const actor = await requireStaffAction();
    await addManagedPlayer(createAdminClient(), actor, parsed.data.displayName);
  } catch (e) {
    logUnexpected("[staff] addManagedPlayer failed", e);
    return { error: ladderErrorMessage(e), added: null };
  }
  revalidatePath("/staff/players");
  revalidatePath("/board");
  return { error: null, added: parsed.data.displayName };
}

const toggleInput = z.object({
  playerId: z.uuid("That player couldn't be found"),
  active: z.enum(["true", "false"]),
});

export async function toggleActiveAction(
  _prev: ToggleState,
  formData: FormData,
): Promise<ToggleState> {
  try {
    const input = toggleInput.parse({
      playerId: formData.get("playerId"),
      active: formData.get("active"),
    });
    const actor = await requireStaffAction();
    await setPlayerActive(createAdminClient(), actor, input.playerId, input.active === "true");
  } catch (e) {
    logUnexpected("[staff] setPlayerActive failed", e);
    return { error: ladderErrorMessage(e) };
  }
  revalidatePath("/staff/players");
  revalidatePath("/board");
  return { error: null };
}
