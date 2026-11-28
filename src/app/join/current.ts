import "server-only";
import { createAdminClient, createUserClient } from "@/lib/supabase/server";

/** The signed-in user (or null) and whether they already have a player row. */
export async function currentUserAndPlayer(): Promise<{
  user: { id: string; email: string | null } | null;
  playerId: string | null;
}> {
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, playerId: null };

  const { data, error } = await createAdminClient()
    .from("players")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return { user: { id: user.id, email: user.email ?? null }, playerId: data?.id ?? null };
}
