import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { fail, isUniqueViolation } from "./errors";
import { planSnapshot } from "./prizes";
import { getBoardRows } from "./queries";
import { londonDate } from "./report";

type Admin = SupabaseClient<Database>;

/**
 * Snapshot every active player's position for today's London date. Idempotent:
 * if today already has a snapshot it does nothing, and a concurrent run that
 * hits the (snapshot_date, player_id) primary key is treated as a no-op.
 */
export async function takeSnapshot(
  db: Admin,
  now = new Date(),
): Promise<{ date: string; inserted: number }> {
  const date = londonDate(now);
  const { count, error } = await db
    .from("position_snapshots")
    .select("player_id", { count: "exact", head: true })
    .eq("snapshot_date", date);
  fail(error);

  const rows = planSnapshot(await getBoardRows(db), date, (count ?? 0) > 0);
  if (!rows || rows.length === 0) return { date, inserted: 0 };

  const { error: iErr } = await db.from("position_snapshots").insert(rows);
  if (isUniqueViolation(iErr)) return { date, inserted: 0 };
  fail(iErr);
  return { date, inserted: rows.length };
}
