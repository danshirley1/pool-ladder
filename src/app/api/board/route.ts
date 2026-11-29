import { NextResponse } from "next/server";
import { isSignedIn } from "@/app/join/signed-in";
import { loadBoard } from "@/components/board/load-board";
import { ladderErrorMessage } from "@/server/ladder/errors";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * The ladder for the board's polling, signed-in users only (on the ladder or not). Includes `me`
 * and `challengeable` for a player. Logged out: 401 before anything is loaded.
 */
export async function GET() {
  if (!(await isSignedIn("board"))) {
    return NextResponse.json(
      { error: "Log in to see the board." },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    return NextResponse.json(await loadBoard(), { headers: NO_STORE });
  } catch (e) {
    console.error("[board] couldn't load the board", e);
    return NextResponse.json({ error: ladderErrorMessage(e) }, { status: 500, headers: NO_STORE });
  }
}
