import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { adjustableStatus, reviseSettledWith } = await import("./service");
import type { ReviseChange, ReviseStore } from "./service";
import { LATER_RESULTS_MESSAGE, type MatchEvent } from "./revise";

const match = { id: "m1", challenger_id: "b", opponent_id: "a" };
// Board after the original result: b (challenger, was #5) beat a (#3) and swapped.
const rowsAfter = [
  { id: "p1", position: 1 },
  { id: "p2", position: 2 },
  { id: "b", position: 3 },
  { id: "p4", position: 4 },
  { id: "a", position: 5 },
];
const T = "2026-11-20T10:00:00.000Z";
const group: MatchEvent[] = [
  { id: 1, matchId: "m1", playerId: "b", from: 5, to: 3, reason: "match", createdAt: T },
  { id: 2, matchId: "m1", playerId: "a", from: 3, to: 5, reason: "match", createdAt: T },
];

function fake(results: ({ message: string } | null)[], over: Partial<ReviseStore> = {}) {
  const calls: { change: ReviseChange; moves: unknown }[] = [];
  const store: ReviseStore = {
    boardRows: async () => rowsAfter,
    matchEvents: async () => group,
    revise: async ({ change, moves }) => {
      calls.push({ change, moves });
      return { error: results.shift() ?? null };
    },
    ...over,
  };
  return { store, calls };
}

const adjust = (winnerId: string): ReviseChange => ({
  void: false,
  winnerId,
  challengerFrames: winnerId === "b" ? 5 : 2,
  opponentFrames: winnerId === "b" ? 3 : 5,
  rules: "epa",
  playedAt: new Date("2026-11-19T12:00:00Z"),
});

describe("reviseSettledWith", () => {
  it("voids with no moves (the SQL reverses)", async () => {
    const { store, calls } = fake([null]);
    await reviseSettledWith(store, match, { void: true });
    expect(calls).toEqual([{ change: { void: true }, moves: [] }]);
  });

  it("adjusting with the same winner re-applies the same swap", async () => {
    const { store, calls } = fake([null]);
    await reviseSettledWith(store, match, adjust("b"));
    expect(calls[0]!.moves).toEqual([
      { playerId: "b", from: 5, to: 3 },
      { playerId: "a", from: 3, to: 5 },
    ]);
  });

  it("adjusting to the higher-placed winner moves nobody", async () => {
    const { store, calls } = fake([null]);
    await reviseSettledWith(store, match, adjust("a"));
    expect(calls[0]!.moves).toEqual([]);
  });

  it("adjusting a void applies the result to the current board (no live moves to reverse)", async () => {
    // Voided after settling: its match group was reversed by staff_edits, so a is back at 3, b at 5.
    const T2 = "2026-11-21T10:00:00.000Z";
    const voided: MatchEvent[] = [
      ...group,
      { id: 3, matchId: "m1", playerId: "a", from: 5, to: 3, reason: "staff_edit", createdAt: T2 },
      { id: 4, matchId: "m1", playerId: "b", from: 3, to: 5, reason: "staff_edit", createdAt: T2 },
    ];
    const current = [
      { id: "p1", position: 1 },
      { id: "p2", position: 2 },
      { id: "a", position: 3 },
      { id: "p4", position: 4 },
      { id: "b", position: 5 },
    ];
    const { store, calls } = fake([null], {
      boardRows: async () => current,
      matchEvents: async () => voided,
    });
    await reviseSettledWith(store, match, adjust("b"));
    expect(calls[0]!.moves).toEqual([
      { playerId: "b", from: 5, to: 3 },
      { playerId: "a", from: 3, to: 5 },
    ]);
  });

  it("adjusting a void that never moved anyone uses the current board", async () => {
    const current = [
      { id: "p1", position: 1 },
      { id: "a", position: 2 },
      { id: "b", position: 3 },
    ];
    const { store, calls } = fake([null], {
      boardRows: async () => current,
      matchEvents: async () => [],
    });
    await reviseSettledWith(store, match, adjust("b"));
    expect(calls[0]!.moves).toEqual([
      { playerId: "b", from: 3, to: 2 },
      { playerId: "a", from: 2, to: 3 },
    ]);
  });

  it("retries on stale_board from the RPC", async () => {
    const { store, calls } = fake([{ message: "stale_board" }, null]);
    await reviseSettledWith(store, match, adjust("b"));
    expect(calls).toHaveLength(2);
  });

  it("retries when the board no longer matches the live events", async () => {
    let n = 0;
    const { store, calls } = fake([null], {
      boardRows: async () =>
        n++ === 0
          ? [
              { id: "a", position: 1 },
              { id: "b", position: 2 },
            ]
          : rowsAfter,
    });
    await reviseSettledWith(store, match, adjust("b"));
    expect(calls).toHaveLength(1);
  });

  it("gives up after three stale attempts", async () => {
    const stale = { message: "stale_board" };
    const { store } = fake([stale, stale, stale]);
    await expect(reviseSettledWith(store, match, { void: true })).rejects.toMatchObject({
      code: "stale_board",
    });
  });

  it.each([
    ["later_results_applied", "not_open", LATER_RESULTS_MESSAGE],
    ["match_not_settled", "not_open", "Only confirmed or void results can be changed here"],
    ["invalid_result", "invalid", "Winner must have more frames"],
  ])("maps %s", async (marker, code, message) => {
    const { store } = fake([{ message: `ERROR: ${marker}` }]);
    await expect(reviseSettledWith(store, match, { void: true })).rejects.toMatchObject({
      code,
      message,
    });
  });

  it("rethrows unknown errors", async () => {
    const { store } = fake([{ message: "connection reset" }]);
    await expect(reviseSettledWith(store, match, { void: true })).rejects.toThrow(
      "connection reset",
    );
  });
});

describe("adjustableStatus", () => {
  it("allows confirmed, conceded and void", () => {
    expect(["confirmed", "conceded", "void"].every(adjustableStatus)).toBe(true);
  });
  it("refuses pending and disputed", () => {
    expect(adjustableStatus("pending")).toBe(false);
    expect(adjustableStatus("disputed")).toBe(false);
  });
});
