import { describe, expect, it } from "vitest";
import {
  applyResult,
  applySlips,
  canChallenge,
  improvement,
  isSlipDue,
  join,
  slipPlaces,
} from "./ladder";

const board = ["a", "b", "c", "d", "e", "f"];
const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n));

describe("join", () => {
  it("adds new players at the foot", () => {
    expect(join(board, "g").board).toEqual([...board, "g"]);
    expect(join(board, "g").moves).toEqual([{ playerId: "g", from: null, to: 7 }]);
  });
  it("rejects duplicates", () => {
    expect(() => join(board, "a")).toThrow();
  });
});

describe("canChallenge", () => {
  it("allows up to three places above", () => {
    expect(canChallenge(board, "e", "b")).toBe(true);
    expect(canChallenge(board, "e", "d")).toBe(true);
  });
  it("rejects more than three places, sideways or down", () => {
    expect(canChallenge(board, "e", "a")).toBe(false);
    expect(canChallenge(board, "e", "e")).toBe(false);
    expect(canChallenge(board, "b", "e")).toBe(false);
  });
});

describe("applyResult", () => {
  it("swaps when the lower player wins", () => {
    const r = applyResult(board, { winnerId: "e", loserId: "b" });
    expect(r.board).toEqual(["a", "e", "c", "d", "b", "f"]);
    expect(r.moves).toEqual([
      { playerId: "e", from: 5, to: 2 },
      { playerId: "b", from: 2, to: 5 },
    ]);
  });
  it("changes nothing when the higher player wins", () => {
    const r = applyResult(board, { winnerId: "b", loserId: "e" });
    expect(r.board).toEqual(board);
    expect(r.moves).toEqual([]);
  });
});

describe("slipPlaces", () => {
  it("hits the top hardest and tapers to the foot", () => {
    const places = board.map((_, i) => slipPlaces(i + 1, board.length, 3));
    expect(places).toEqual([3, 3, 2, 2, 1, 0]);
  });
  it("handles tiny boards", () => {
    expect(slipPlaces(1, 1, 3)).toBe(0);
    expect(slipPlaces(1, 2, 3)).toBe(1);
  });
});

describe("applySlips", () => {
  it("drops an inactive #1 three places", () => {
    expect(applySlips(board, ["a"], 3).board).toEqual(["b", "c", "d", "a", "e", "f"]);
  });
  it("leaves the foot where it is", () => {
    expect(applySlips(board, ["f"], 3).board).toEqual(board);
  });
  it("processes several inactive players top-first", () => {
    // a slips 3 (to 4): b c d a e f; then c (now #2) slips 3: b d a e c f
    expect(applySlips(board, ["c", "a"], 3).board).toEqual(["b", "d", "a", "e", "c", "f"]);
  });
});

describe("isSlipDue", () => {
  const cfg = { graceDays: 14, periodDays: 7 };
  it("waits out the grace period after the last match", () => {
    expect(isSlipDue(day(0), null, day(0), day(13), cfg)).toBe(false);
    expect(isSlipDue(day(0), null, day(0), day(14), cfg)).toBe(true);
  });
  it("uses join date when they have never played", () => {
    expect(isSlipDue(null, null, day(0), day(14), cfg)).toBe(true);
  });
  it("slips again each period", () => {
    expect(isSlipDue(day(0), day(14), day(0), day(20), cfg)).toBe(false);
    expect(isSlipDue(day(0), day(14), day(0), day(21), cfg)).toBe(true);
  });
  it("resets after a new match", () => {
    expect(isSlipDue(day(20), day(14), day(0), day(30), cfg)).toBe(false);
  });
});

describe("improvement", () => {
  it("is start minus end", () => {
    expect(improvement(10, 4)).toBe(6);
  });
  it("ignores a deliberate drop just before the cycle", () => {
    // Was #5 a week before, dropped to #12 at cycle start, climbed to #3.
    expect(improvement(12, 3, [5, 8, 12])).toBe(2);
  });
});
