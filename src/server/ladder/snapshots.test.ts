import { describe, expect, it, vi } from "vitest";
import type { BoardRow } from "./board";

vi.mock("server-only", () => ({}));
const { takeSnapshot } = await import("./snapshots");
type Store = import("./snapshots").SnapshotStore;

const NOW = new Date("2026-11-28T18:00:00Z");
const row = (id: string, position: number, active = true): BoardRow => ({
  playerId: id,
  displayName: id,
  position,
  managed: false,
  active,
  lastPlayedAt: null,
  openChallengeWith: [],
});

function memoryStore(): Store & { rows: { snapshot_date: string; player_id: string }[] } {
  const rows: { snapshot_date: string; player_id: string; position: number }[] = [];
  return {
    rows,
    countForDate: async (d) => rows.filter((r) => r.snapshot_date === d).length,
    boardRows: async () => [row("a", 1), row("b", 2, false), row("c", 3)],
    insert: async (rs) => {
      rows.push(...rs);
      return null;
    },
  };
}

describe("takeSnapshot", () => {
  it("records active players for today's London date", async () => {
    const store = memoryStore();
    expect(await takeSnapshot(store, NOW)).toEqual({ date: "2026-11-28", inserted: 2 });
    expect(store.rows.map((r) => r.player_id)).toEqual(["a", "c"]);
  });

  it("is idempotent: a second call the same day inserts nothing", async () => {
    const store = memoryStore();
    await takeSnapshot(store, NOW);
    expect(await takeSnapshot(store, new Date("2026-11-28T22:00:00Z"))).toEqual({
      date: "2026-11-28",
      inserted: 0,
    });
    expect(store.rows).toHaveLength(2);
  });

  it("treats a primary-key clash (a concurrent run) as a no-op", async () => {
    const store: Store = {
      countForDate: async () => 0,
      boardRows: async () => [row("a", 1)],
      insert: async () => ({ code: "23505", message: "duplicate key value" }),
    };
    expect(await takeSnapshot(store, NOW)).toEqual({ date: "2026-11-28", inserted: 0 });
  });

  it("throws on any other insert error", async () => {
    const store: Store = {
      countForDate: async () => 0,
      boardRows: async () => [row("a", 1)],
      insert: async () => ({ code: "42501", message: "permission denied" }),
    };
    await expect(takeSnapshot(store, NOW)).rejects.toThrow();
  });

  it("uses the London date just after midnight in summer", async () => {
    const store = memoryStore();
    expect((await takeSnapshot(store, new Date("2026-07-01T23:30:00Z"))).date).toBe("2026-07-02");
  });
});
