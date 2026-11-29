import "server-only";
import { cache } from "react";
import { createUserClient } from "@/lib/supabase/server";
import { LadderError } from "@/server/ladder/errors";
import type { Actor } from "@/server/ladder/service";
import { actorFromRows, playerActorFromRows, type StaffRole } from "./actor";

/**
 * The signed-in user's own rows, once per request. Uses the user-scoped client:
 * RLS lets a user read their own staff_members row, and players are public.
 */
const loadSessionRows = cache(
  async (): Promise<{
    userId: string;
    isStaff: boolean;
    staffRole: StaffRole | null;
    playerId: string | null;
  } | null> => {
    const supabase = await createUserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const [staff, player] = await Promise.all([
      supabase.from("staff_members").select("user_id, role").eq("user_id", user.id).maybeSingle(),
      supabase.from("players").select("id").eq("user_id", user.id).maybeSingle(),
    ]);
    if (staff.error) throw new Error(staff.error.message);
    if (player.error) throw new Error(player.error.message);
    return {
      userId: user.id,
      isStaff: staff.data !== null,
      staffRole: staff.data?.role ?? null,
      playerId: player.data?.id ?? null,
    };
  },
);

/**
 * The signed-in user as an Actor (staff wins over player), or null if not
 * logged in / neither. Use inside /staff; player pages use requirePlayerAction.
 */
export async function resolveActor(): Promise<Actor | null> {
  const rows = await loadSessionRows();
  return rows ? actorFromRows(rows) : null;
}

/** The signed-in user's staff role ('staff' | 'super_admin'), or null (signed out / not staff). */
export async function currentStaffRole(): Promise<StaffRole | null> {
  const rows = await loadSessionRows();
  return rows?.staffRole ?? null;
}

/** Like resolveActor, but throws forbidden ("Please log in") when there's no actor. */
export async function requireActor(): Promise<Actor> {
  const actor = await resolveActor();
  if (!actor) throw new LadderError("forbidden", "Please log in");
  return actor;
}

/**
 * For player pages (/report, /matches): always acts as the user's own player,
 * even if they're also staff. The user id comes from the session and the
 * player id from their own player row, never from the form.
 */
export async function requirePlayerAction(): Promise<Actor & { kind: "player" }> {
  const rows = await loadSessionRows();
  if (!rows) throw new LadderError("forbidden", "Please log in");
  const actor = playerActorFromRows(rows);
  if (!actor) throw new LadderError("forbidden", "You need to be on the ladder to do that");
  return actor;
}
