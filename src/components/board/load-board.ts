import "server-only";
import { currentUserAndPlayer } from "@/app/join/current";
import { createUserClient } from "@/lib/supabase/server";
import { challengeableFor } from "@/server/ladder/board";
import { getBoardRows } from "@/server/ladder/queries";
import { toBoardResponse, type BoardResponse } from "./view-model";

/**
 * Public board plus, for a signed-in player, who they can challenge. Shared by
 * page.tsx and /api/board. Public reads under RLS (no service role); only the
 * fields the board shows are returned.
 */
export async function loadBoard(): Promise<BoardResponse> {
  const [rows, viewer] = await Promise.all([
    getBoardRows(await createUserClient()),
    currentUserAndPlayer().catch((e) => {
      console.error("[board] couldn't resolve the signed-in player", e);
      return { user: null, playerId: null };
    }),
  ]);
  const me = viewer.playerId;
  return toBoardResponse(rows, me, challengeableFor(rows, me));
}
