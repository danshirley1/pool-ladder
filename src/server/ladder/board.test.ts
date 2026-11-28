import { describe, expect, it } from "vitest";
import { challengeableFor, type BoardRow } from "./board";

const row = (id: string, position: number, extra: Partial<BoardRow> = {}): BoardRow => ({
  playerId: id,
  displayName: id,
  position,
  managed: false,
  active: true,
  lastPlayedAt: null,
  openChallengeWith: [],
  ...extra,
});

const ladder = (n: number) => Array.from({ length: n }, (_, i) => row(`p${i + 1}`, i + 1));
const ids = (s: Set<string>) => [...s].sort();

describe("challengeableFor", () => {
  const rows = ladder(8);

  it("gives the top player nobody", () => {
    expect(ids(challengeableFor(rows, "p1"))).toEqual([]);
  });

  it("lets position 2 challenge only position 1", () => {
    expect(ids(challengeableFor(rows, "p2"))).toEqual(["p1"]);
  });

  it("lets position 5 challenge positions 2-4", () => {
    expect(ids(challengeableFor(rows, "p5"))).toEqual(["p2", "p3", "p4"]);
  });

  it("never includes the actor or anyone below them", () => {
    const s = challengeableFor(rows, "p5");
    expect(s.has("p5")).toBe(false);
    expect(s.has("p6")).toBe(false);
  });

  it.each([null, undefined, "", "not-on-ladder"])("gives %j (not on the ladder) nobody", (id) => {
    expect(ids(challengeableFor(rows, id))).toEqual([]);
  });

  it("counts places in board order when stored positions have gaps", () => {
    const gappy = [row("a", 1), row("b", 2), row("c", 5), row("d", 9), row("e", 10)];
    expect(ids(challengeableFor(gappy, "e"))).toEqual(["b", "c", "d"]);
  });

  it("doesn't depend on input order", () => {
    const shuffled = [rows[4]!, rows[0]!, rows[7]!, rows[2]!, rows[1]!, rows[3]!];
    expect(ids(challengeableFor(shuffled, "p5"))).toEqual(["p2", "p3", "p4"]);
  });

  it("excludes someone the actor already has an open challenge with (either direction)", () => {
    const withOpen = ladder(5).map((r) =>
      r.playerId === "p5"
        ? { ...r, openChallengeWith: ["p3"] }
        : r.playerId === "p2"
          ? { ...r, openChallengeWith: ["p5"] }
          : r,
    );
    expect(ids(challengeableFor(withOpen, "p5"))).toEqual(["p4"]);
  });

  it("excludes inactive targets without widening the window", () => {
    const withInactive = ladder(5).map((r) => (r.playerId === "p3" ? { ...r, active: false } : r));
    expect(ids(challengeableFor(withInactive, "p5"))).toEqual(["p2", "p4"]);
  });

  it("gives an inactive actor nobody", () => {
    const inactiveActor = ladder(5).map((r) => (r.playerId === "p5" ? { ...r, active: false } : r));
    expect(ids(challengeableFor(inactiveActor, "p5"))).toEqual([]);
  });

  it("respects a custom gap", () => {
    expect(ids(challengeableFor(rows, "p5", 1))).toEqual(["p4"]);
  });
});
