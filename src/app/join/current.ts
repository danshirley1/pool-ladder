import "server-only";
import { cache } from "react";
import { createUserClient } from "@/lib/supabase/server";

/**
 * The signed-in user (or null) and their player row id, once per request
 * (cached, so the header and the page share one lookup). Uses the user-scoped
 * client: players are publicly readable under RLS, so no service role needed.
 */
export const currentUserAndPlayer = cache(
  async (): Promise<{
    user: { id: string; email: string | null } | null;
    playerId: string | null;
  }> => {
    const supabase = await createUserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { user: null, playerId: null };

    const { data, error } = await supabase
      .from("players")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { user: { id: user.id, email: user.email ?? null }, playerId: data?.id ?? null };
  },
);
