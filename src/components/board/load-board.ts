import "server-only";
import { currentUserAndPlayer } from "@/app/join/current";
import { createAdminClient } from "@/lib/supabase/server";
import { challengeableFor } from "@/server/ladder/board";
import { getBoardRows } from "@/server/ladder/queries";
import type { BoardResponse } from "./view-model";

/** Public board plus, for a signed-in player, who they can challenge. Shared by page.tsx and /api/board. */
export async function loadBoard(): Promise<BoardResponse> {
  const [rows, viewer] = await Promise.all([
    getBoardRows(createAdminClient()),
    currentUserAndPlayer().catch(() => ({ user: null, playerId: null })),
  ]);
  const me = viewer.playerId;
  return { rows, challengeable: [...challengeableFor(rows, me)], me };
}
