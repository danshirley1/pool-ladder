import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { notifyEnv, publicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/server";
import { concedeExpired } from "@/server/ladder/service";
import { takeSnapshot } from "@/server/ladder/snapshots";
import { sendDue } from "@/server/notify/sender";
import { selectTransport } from "@/server/notify/transports";

export const dynamic = "force-dynamic";

function authorised(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Idempotent housekeeping; safe to call hourly. */
export async function GET(request: NextRequest) {
  if (!authorised(request)) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const db = createAdminClient();
  const conceded = await concedeExpired(db);
  // Idempotent per London day, so the hourly cron takes at most one snapshot a day.
  const snapshot = await takeSnapshot(db);
  // After conceding, so result_auto_conceded rows queued just now go out this run.
  const notifications = await sendDue(db, new Date(), selectTransport(notifyEnv()), {
    siteUrl: publicEnv().NEXT_PUBLIC_SITE_URL,
  });
  return NextResponse.json({ conceded, snapshot, notifications });
}
