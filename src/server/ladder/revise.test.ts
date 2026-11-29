import { describe, expect, it } from "vitest";
import { applyResult } from "@/lib/ladder/ladder";
import {
  LATER_RESULTS_MESSAGE,
  liveGroupsByMatch,
  liveMatchGroup,
  reverseBoard,
  reviseBlock,
  StaleBoardError,
  type MatchEvent,
} from "./revise";

const T1 = "2026-11-20T10:00:00.000Z";
const T2 = "2026-11-25T10:00:00.000Z";
const T3 = "2026-11-28T10:00:00.000Z";

const ev = (
  id: number,
  playerId: string,
  from: number | null,
  to: number,
  reason: MatchEvent["reason"],
  createdAt: string,
  matchId = "m1",
): MatchEvent => ({ id, matchId, playerId, from, to, reason, createdAt });

describe("liveMatchGroup", () => {
  it("is the original group when nothing was revised", () => {
    const g = [ev(2, "b", 3, 5, "match", T1), ev(1, "a", 5, 3, "match", T1)];
    expect(liveMatchGroup(g).map((e) => e.id)).toEqual([1, 2]);
  });

  it("is the newest group after an adjust (same txn as its staff_edits)", () => {
    const g = [
      ev(1, "a", 5, 3, "match", T1),
      ev(2, "b", 3, 5, "match", T1),
      ev(3, "b", 5, 3, "staff_edit", T2),
      ev(4, "a", 3, 5, "staff_edit", T2),
      ev(5, "a", 5, 3, "match", T2),
      ev(6, "b", 3, 5, "match", T2),
    ];
    expect(liveMatchGroup(g).map((e) => e.id)).toEqual([5, 6]);
  });

  it("is empty after an adjust that produced no moves (old group already reversed)", () => {
    const g = [
      ev(1, "a", 5, 3, "match", T1),
      ev(2, "b", 3, 5, "match", T1),
      ev(3, "b", 5, 3, "staff_edit", T2),
      ev(4, "a", 3, 5, "staff_edit", T2),
    ];
    expect(liveMatchGroup(g)).toEqual([]);
  });

  it("is empty when the match never moved anyone", () => {
    expect(liveMatchGroup([])).toEqual([]);
  });

  it("follows a second adjust", () => {
    const g = [
      ev(1, "a", 5, 3, "match", T1),
      ev(3, "a", 3, 5, "staff_edit", T2),
      ev(5, "a", 5, 3, "match", T2),
      ev(7, "a", 3, 5, "staff_edit", T3),
      ev(8, "a", 5, 4, "match", T3),
    ];
    expect(liveMatchGroup(g).map((e) => e.id)).toEqual([8]);
  });
});

describe("liveGroupsByMatch", () => {
  it("splits by match", () => {
    const m = liveGroupsByMatch([
      ev(1, "a", 5, 3, "match", T1, "m1"),
      ev(2, "c", 2, 1, "match", T1, "m2"),
      ev(3, "a", 3, 5, "staff_edit", T2, "m1"),
    ]);
    expect(m.get("m1")).toEqual([]);
    expect(m.get("m2")?.map((e) => e.id)).toEqual([2]);
  });
});

describe("reverseBoard", () => {
  const before = ["p1", "p2", "a", "p4", "b"]; // b is #5, a is #3
  const rowsOf = (board: readonly string[]) => board.map((id, i) => ({ id, position: i + 1 }));

  it("undoes a swap, and re-applying the same result gives the same board", () => {
    const applied = applyResult(before, { winnerId: "b", loserId: "a" });
    expect(applied.board).toEqual(["p1", "p2", "b", "p4", "a"]);
    const group = applied.moves.map((m, i) => ({
      id: i + 1,
      playerId: m.playerId,
      from: m.from,
      to: m.to,
    }));
    const undone = reverseBoard(rowsOf(applied.board), group);
    expect(undone).toEqual(before);
    expect(applyResult(undone, { winnerId: "b", loserId: "a" }).board).toEqual(applied.board);
  });

  it("supports changing the winner after the reverse", () => {
    const applied = applyResult(before, { winnerId: "b", loserId: "a" });
    const group = applied.moves.map((m, i) => ({
      id: i + 1,
      playerId: m.playerId,
      from: m.from,
      to: m.to,
    }));
    const undone = reverseBoard(rowsOf(applied.board), group);
    // a (higher) wins instead: nobody moves.
    expect(applyResult(undone, { winnerId: "a", loserId: "b" }).moves).toEqual([]);
  });

  it("leaves the board alone with no live group", () => {
    expect(reverseBoard(rowsOf(before), [])).toEqual(before);
  });

  it("throws stale_board when a player has moved since", () => {
    const group = [{ id: 1, playerId: "a", from: 5, to: 3 }];
    expect(() => reverseBoard(rowsOf(["p1", "a", "p3"]), group)).toThrow(StaleBoardError);
  });
});

describe("reviseBlock", () => {
  it("allows only the most recent settled result", () => {
    expect(reviseBlock("m9", "m9")).toBeNull();
    expect(reviseBlock("m1", "m9")).toBe(LATER_RESULTS_MESSAGE);
    expect(reviseBlock("m1", null)).toBe(LATER_RESULTS_MESSAGE);
    expect(reviseBlock("m1", "m9", "confirmed")).toBe(LATER_RESULTS_MESSAGE);
  });

  it("never blocks adjusting a void, even when it isn't the latest", () => {
    expect(reviseBlock("v1", "m9", "void")).toBeNull();
    expect(reviseBlock("v1", null, "void")).toBeNull();
  });
});
