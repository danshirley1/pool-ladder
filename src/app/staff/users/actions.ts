"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { setRole } from "@/server/admin/users";
import { ladderErrorMessage, LadderError } from "@/server/ladder/errors";
import { requireSuperAdminAction } from "../guard";

export type RoleState = { error: string | null; changed: string | null };

/** Super admins only: change a user's staff role (or remove staff access). */
export async function setRoleAction(_prev: RoleState, formData: FormData): Promise<RoleState> {
  const role = String(formData.get("role") ?? "");
  try {
    const actor = await requireSuperAdminAction();
    await setRole(createAdminClient(), actor, String(formData.get("userId") ?? ""), role);
  } catch (e) {
    if (!(e instanceof LadderError)) console.error("[staff] setRole failed", e);
    return { error: ladderErrorMessage(e), changed: null };
  }
  revalidatePath("/staff/users");
  return { error: null, changed: role };
}
