import "server-only";
import { createAdminClient, createUserClient } from "@/lib/supabase/server";
import { LadderError } from "@/server/ladder/errors";
import type { Actor } from "@/server/ladder/service";
import { actorFromRows } from "./actor";

/** The signed-in user as an Actor, or null if not logged in / not staff or a player. */
export async function resolveActor(): Promise<Actor | null> {
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = createAdminClient();
  const [staff, player] = await Promise.all([
    admin.from("staff_members").select("user_id").eq("user_id", user.id).maybeSingle(),
    admin.from("players").select("id").eq("user_id", user.id).maybeSingle(),
  ]);
  if (staff.error) throw new Error(staff.error.message);
  if (player.error) throw new Error(player.error.message);

  return actorFromRows({
    userId: user.id,
    isStaff: staff.data !== null,
    playerId: player.data?.id ?? null,
  });
}

/** Like resolveActor, but throws forbidden ("Please log in") when there's no actor. */
export async function requireActor(): Promise<Actor> {
  const actor = await resolveActor();
  if (!actor) throw new LadderError("forbidden", "Please log in");
  return actor;
}
