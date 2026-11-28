import { NextResponse } from "next/server";
import { loadBar } from "@/app/bar/load";

export const dynamic = "force-dynamic";

/** Data for the pub TV (/bar). Public, uncached; no user ids or emails. */
export async function GET() {
  try {
    return NextResponse.json(await loadBar(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[bar] couldn't load bar data", e);
    return NextResponse.json(
      { error: "Couldn't load the board" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
