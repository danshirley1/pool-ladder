import { NextResponse, type NextRequest } from "next/server";
import { currentUserAndPlayer } from "@/app/join/current";
import { createUserClient } from "@/lib/supabase/server";
import { inviteStatus } from "@/server/ladder/play";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** Inviter's polling: GET /api/play/status?token=… → InviteStatus (names, ranks, state, times). */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  try {
    const { playerId } = await currentUserAndPlayer();
    if (!playerId)
      return NextResponse.json({ error: "not found" }, { status: 404, headers: NO_STORE });
    const status = await inviteStatus(
      await createUserClient(),
      playerId,
      token.slice(0, 1000),
      "inviter",
    );
    if (!status)
      return NextResponse.json({ error: "not found" }, { status: 404, headers: NO_STORE });
    return NextResponse.json(status, { headers: NO_STORE });
  } catch (e) {
    console.error("[play] status failed", e instanceof Error ? e.message : String(e));
    return NextResponse.json({ error: "unavailable" }, { status: 500, headers: NO_STORE });
  }
}
