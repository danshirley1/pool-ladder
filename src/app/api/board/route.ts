import { NextResponse } from "next/server";
import { loadBoard } from "@/components/board/load-board";
import { ladderErrorMessage } from "@/server/ladder/errors";

export const dynamic = "force-dynamic";

/** Public ladder for the board's polling. Includes `me` and `challengeable` when signed in. */
export async function GET() {
  try {
    return NextResponse.json(await loadBoard(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error("[board] couldn't load the board", e);
    return NextResponse.json(
      { error: ladderErrorMessage(e) },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
