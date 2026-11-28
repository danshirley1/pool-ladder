import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { notifyEnv, publicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/server";
import { concedeExpired } from "@/server/ladder/service";
import { supabaseSnapshotStore, takeSnapshot } from "@/server/ladder/snapshots";
import { sendDue, supabaseNotifyStore } from "@/server/notify/sender";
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

type Step<T> = { ok: true; result: T } | { ok: false; error: true };

/** Run one step; a failure is logged (message only) and doesn't stop the others. */
async function step<T>(name: string, run: () => Promise<T>): Promise<Step<T>> {
  try {
    return { ok: true, result: await run() };
  } catch (e) {
    console.error(`[cron] ${name} failed:`, e instanceof Error ? e.message : String(e));
    return { ok: false, error: true };
  }
}

/**
 * Idempotent housekeeping; safe to call hourly with `Authorization: Bearer <CRON_SECRET>`.
 * 401 `{ error: "unauthorised" }` without it. Otherwise 200 with one entry per step,
 * each `{ ok: true, result }` or `{ ok: false, error: true }`:
 *
 *   {
 *     conceded:      { ok, result: number },                       // results auto-conceded
 *     snapshot:      { ok, result: { date, inserted } },           // at most once per London day
 *     notifications: { ok, result: { sent, skipped, failed, deferred, disabled? } }
 *   }
 */
export async function GET(request: NextRequest) {
  if (!authorised(request)) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const db = createAdminClient();

  const conceded = await step("concede", () => concedeExpired(db));
  const snapshot = await step("snapshot", () => takeSnapshot(supabaseSnapshotStore(db)));
  // After conceding, so result_auto_conceded rows queued just now go out this run.
  const notifications = await step("notifications", () =>
    sendDue(supabaseNotifyStore(db), new Date(), selectTransport(notifyEnv()), {
      siteUrl: publicEnv().NEXT_PUBLIC_SITE_URL,
    }),
  );
  return NextResponse.json({ conceded, snapshot, notifications });
}
