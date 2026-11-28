import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { BoardRow } from "./board";
import { fail, isUniqueViolation } from "./errors";
import { planSnapshot } from "./prizes";
import { getBoardRows } from "./queries";
import { londonDate } from "./report";

type Admin = SupabaseClient<Database>;

/** The data takeSnapshot needs; Supabase in production, a fake in tests. */
export type SnapshotStore = {
  countForDate(date: string): Promise<number>;
  boardRows(): Promise<BoardRow[]>;
  insert(
    rows: { snapshot_date: string; player_id: string; position: number }[],
  ): Promise<{ message: string; code?: string } | null>;
};

export function supabaseSnapshotStore(db: Admin): SnapshotStore {
  return {
    async countForDate(date) {
      const { count, error } = await db
        .from("position_snapshots")
        .select("player_id", { count: "exact", head: true })
        .eq("snapshot_date", date);
      fail(error);
      return count ?? 0;
    },
    boardRows: () => getBoardRows(db),
    async insert(rows) {
      const { error } = await db.from("position_snapshots").insert(rows);
      return error;
    },
  };
}

/**
 * Snapshot every active player's position for today's London date. Idempotent:
 * if today already has a snapshot it does nothing, and a concurrent run that
 * hits the (snapshot_date, player_id) primary key is treated as a no-op.
 *
 * It's the board as of the first cron run of the London day (hourly), not
 * exactly midnight: results confirmed before that run are already included.
 * Only active players are recorded, so a player reactivated mid-cycle has no
 * baseline for "most improved" that cycle.
 */
export async function takeSnapshot(
  store: SnapshotStore,
  now = new Date(),
): Promise<{ date: string; inserted: number }> {
  const date = londonDate(now);
  const rows = planSnapshot(await store.boardRows(), date, (await store.countForDate(date)) > 0);
  if (!rows || rows.length === 0) return { date, inserted: 0 };

  const error = await store.insert(rows);
  if (isUniqueViolation(error)) return { date, inserted: 0 };
  fail(error);
  return { date, inserted: rows.length };
}
