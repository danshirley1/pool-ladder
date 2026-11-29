import { describe, expect, it } from "vitest";
import { canChallenge } from "@/lib/ladder/ladder";
import type { WindowRules } from "@/lib/provisional";
import { challengeableFor, displayPositions, reportableOpponents, type BoardRow } from "./board";

const LEGACY: WindowRules = {
  inactiveCountInChallengeWindow: true,
  allowChallengeWhenTargetHasOpenChallenge: true,
};
const DEFAULT: WindowRules = {
  inactiveCountInChallengeWindow: false,
  allowChallengeWhenTargetHasOpenChallenge: false,
};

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

  it("flag true: inactive targets still use a place, so the window doesn't widen", () => {
    const withInactive = ladder(5).map((r) => (r.playerId === "p3" ? { ...r, active: false } : r));
    expect(ids(challengeableFor(withInactive, "p5", 3, LEGACY))).toEqual(["p2", "p4"]);
  });

  it("flag false (default): the window walks past inactive players to the next active ones", () => {
    const withInactive = ladder(5).map((r) => (r.playerId === "p3" ? { ...r, active: false } : r));
    expect(ids(challengeableFor(withInactive, "p5", 3, DEFAULT))).toEqual(["p1", "p2", "p4"]);
    expect(ids(challengeableFor(withInactive, "p5"))).toEqual(["p1", "p2", "p4"]);
  });

  it("walks past a cluster of inactive players right above the actor", () => {
    const cluster = ladder(9).map((r) =>
      ["p6", "p7", "p8"].includes(r.playerId) ? { ...r, active: false } : r,
    );
    expect(ids(challengeableFor(cluster, "p9", 3, DEFAULT))).toEqual(["p3", "p4", "p5"]);
    expect(ids(challengeableFor(cluster, "p9", 3, LEGACY))).toEqual([]);
  });

  it("Q9 default: someone with an open challenge with a third player can't be challenged", () => {
    const busy = ladder(5).map((r) =>
      r.playerId === "p3"
        ? { ...r, openChallengeWith: ["p1"] }
        : r.playerId === "p1"
          ? { ...r, openChallengeWith: ["p3"] }
          : r,
    );
    expect(ids(challengeableFor(busy, "p5", 3, DEFAULT))).toEqual(["p2", "p4"]);
    expect(ids(challengeableFor(busy, "p5", 3, LEGACY))).toEqual(["p2", "p3", "p4"]);
  });

  it("Q9: a challenger with an open challenge elsewhere can still challenge someone free", () => {
    const meBusy = ladder(6).map((r) =>
      r.playerId === "p5"
        ? { ...r, openChallengeWith: ["p6"] }
        : r.playerId === "p6"
          ? { ...r, openChallengeWith: ["p5"] }
          : r,
    );
    expect(ids(challengeableFor(meBusy, "p5", 3, DEFAULT))).toEqual(["p2", "p3", "p4"]);
  });

  it("gives an inactive actor nobody", () => {
    const inactiveActor = ladder(5).map((r) => (r.playerId === "p5" ? { ...r, active: false } : r));
    expect(ids(challengeableFor(inactiveActor, "p5"))).toEqual([]);
  });

  it("respects a custom gap", () => {
    expect(ids(challengeableFor(rows, "p5", 1))).toEqual(["p4"]);
  });
});

describe("reportableOpponents", () => {
  const ids = (rows: BoardRow[]) => rows.map((r) => r.playerId);
  const rows = ladder(10);

  it("includes up to 3 places above and below, ordered by position", () => {
    expect(ids(reportableOpponents(rows, "p5"))).toEqual(["p2", "p3", "p4", "p6", "p7", "p8"]);
  });

  it("clips at the top and bottom", () => {
    expect(ids(reportableOpponents(rows, "p1"))).toEqual(["p2", "p3", "p4"]);
    expect(ids(reportableOpponents(rows, "p10"))).toEqual(["p7", "p8", "p9"]);
  });

  it("counts places in board order when positions have gaps", () => {
    const gappy = [row("a", 1), row("b", 4), row("c", 7), row("d", 20), row("e", 21), row("f", 40)];
    expect(ids(reportableOpponents(gappy, "a"))).toEqual(["b", "c", "d"]);
  });

  it("flag true: skips inactive players but they still count as places", () => {
    const withInactive = ladder(8).map((r) => (r.playerId === "p4" ? { ...r, active: false } : r));
    expect(ids(reportableOpponents(withInactive, "p5", 3, LEGACY))).toEqual([
      "p2",
      "p3",
      "p6",
      "p7",
      "p8",
    ]);
  });

  it("flag false (default): inactive players drop out of the count, both directions", () => {
    const withInactive = ladder(9).map((r) =>
      ["p4", "p6"].includes(r.playerId) ? { ...r, active: false } : r,
    );
    expect(ids(reportableOpponents(withInactive, "p5", 3, DEFAULT))).toEqual([
      "p1",
      "p2",
      "p3",
      "p7",
      "p8",
      "p9",
    ]);
  });

  it("agrees with challengeableFor on the window above, for both flag values", () => {
    const rows = ladder(12).map((r) =>
      ["p8", "p9", "p10"].includes(r.playerId) ? { ...r, active: false } : r,
    );
    for (const rules of [DEFAULT, LEGACY]) {
      const above = reportableOpponents(rows, "p11", 3, rules)
        .filter((r) => r.position < 11)
        .map((r) => r.playerId)
        .sort();
      const challengeable = challengeableFor(rows, "p11", 3, {
        ...rules,
        allowChallengeWhenTargetHasOpenChallenge: true,
      });
      expect(above).toEqual([...challengeable].sort());
    }
  });

  it("adds someone outside the window I have an open challenge with (either direction)", () => {
    const withOpen = rows.map((r) =>
      r.playerId === "p1"
        ? { ...r, openChallengeWith: ["p9"] }
        : r.playerId === "p9"
          ? { ...r, openChallengeWith: ["p1"] }
          : r,
    );
    expect(ids(reportableOpponents(withOpen, "p9"))).toEqual(["p1", "p6", "p7", "p8", "p10"]);
    const oneSided = rows.map((r) =>
      r.playerId === "p1" ? { ...r, openChallengeWith: ["p9"] } : r,
    );
    expect(ids(reportableOpponents(oneSided, "p9"))).toContain("p1");
  });

  it("never includes me", () => {
    expect(ids(reportableOpponents(rows, "p5"))).not.toContain("p5");
  });

  it.each([null, undefined, "", "nobody"])("is empty for %j (not on the ladder)", (id) => {
    expect(reportableOpponents(rows, id)).toEqual([]);
  });

  it("is empty for an inactive player with no open challenges", () => {
    const inactiveMe = rows.map((r) => (r.playerId === "p5" ? { ...r, active: false } : r));
    expect(reportableOpponents(inactiveMe, "p5")).toEqual([]);
  });
});

describe("direct reports (canChallenge) and challenges agree on the window", () => {
  // Every activity pattern over 8 players; every actor/target pair; both flag values.
  const N = 8;
  for (const inactiveCount of [false, true]) {
    it(`agrees for inactiveCount=${inactiveCount}`, () => {
      const rules: WindowRules = {
        inactiveCountInChallengeWindow: inactiveCount,
        allowChallengeWhenTargetHasOpenChallenge: true,
      };
      for (let mask = 0; mask < 1 << N; mask++) {
        const rows = ladder(N).map((r, i) => ({ ...r, active: !(mask & (1 << i)) }));
        const board = rows.map((r) => r.playerId);
        const isActive = (id: string) => rows.find((r) => r.playerId === id)!.active;
        for (const actor of rows.filter((r) => r.active)) {
          const challengeable = challengeableFor(rows, actor.playerId, 3, rules);
          for (const target of rows.filter((r) => r.active && r.playerId !== actor.playerId)) {
            expect(
              canChallenge(board, actor.playerId, target.playerId, 3, { isActive, inactiveCount }),
            ).toBe(challengeable.has(target.playerId));
          }
        }
      }
    });
  }
});

describe("displayPositions", () => {
  it("keeps active rows in stored order and numbers them 1..n", () => {
    const rows = [
      { id: "jess", position: 3, active: true },
      { id: "priya", position: 1, active: false },
      { id: "bob", position: 9, active: true },
      { id: "mo", position: 2, active: true },
    ];
    expect(displayPositions(rows).map(({ row, shown }) => [row.id, shown])).toEqual([
      ["mo", 1],
      ["jess", 2],
      ["bob", 3],
    ]);
    // Stored positions are untouched.
    expect(rows.map((r) => r.position)).toEqual([3, 1, 9, 2]);
  });
});
