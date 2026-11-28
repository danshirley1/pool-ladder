import { describe, expect, it } from "vitest";
import type { BoardRow } from "./board";
import {
  baselineRange,
  computeStandings,
  cycleWindow,
  matchesInWindow,
  pickBaseline,
  planSnapshot,
  type WindowMatch,
} from "./prizes";

const row = (id: string, position: number, extra: Partial<BoardRow> = {}): BoardRow => ({
  playerId: id,
  displayName: id.toUpperCase(),
  position,
  managed: false,
  active: true,
  lastPlayedAt: null,
  openChallengeWith: [],
  ...extra,
});

const match = (
  o: Partial<WindowMatch> & Pick<WindowMatch, "challengerId" | "opponentId" | "winnerId">,
): WindowMatch => ({
  challengerFrames: 3,
  opponentFrames: 1,
  playedAt: "2026-11-10T12:00:00Z",
  status: "confirmed",
  ...o,
});

describe("cycleWindow", () => {
  it("uses the prize_cycles row when there is one", () => {
    expect(cycleWindow({ startsOn: "2026-10-01", endsOn: "2027-01-01" }, "2026-11-28")).toEqual({
      startsOn: "2026-10-01",
      endsOn: "2027-01-01",
      provisional: false,
    });
  });

  it("falls back to a provisional calendar month", () => {
    expect(cycleWindow(null, "2026-11-28")).toEqual({
      startsOn: "2026-11-01",
      endsOn: "2026-12-01",
      provisional: true,
    });
    expect(cycleWindow(null, "2026-12-15").endsOn).toBe("2027-01-01");
  });
});

describe("baseline", () => {
  it("looks back from cycle start", () => {
    expect(baselineRange("2026-11-01", 28)).toEqual({ from: "2026-10-04", to: "2026-11-01" });
  });

  it("picks each player's latest snapshot inside the range", () => {
    const base = pickBaseline(
      [
        { date: "2026-10-01", playerId: "a", position: 9 }, // too early
        { date: "2026-10-10", playerId: "a", position: 6 },
        { date: "2026-10-31", playerId: "a", position: 5 },
        { date: "2026-11-02", playerId: "a", position: 1 }, // after start
        { date: "2026-10-20", playerId: "b", position: 2 },
      ],
      { from: "2026-10-04", to: "2026-11-01" },
    );
    expect(Object.fromEntries(base)).toEqual({ a: 5, b: 2 });
  });
});

describe("matchesInWindow", () => {
  const w = { startsOn: "2026-11-01", endsOn: "2026-12-01" };
  it("keeps confirmed/conceded matches inside the window", () => {
    const ms = [
      match({ challengerId: "a", opponentId: "b", winnerId: "a" }),
      match({ challengerId: "a", opponentId: "b", winnerId: "a", status: "conceded" }),
      match({ challengerId: "a", opponentId: "b", winnerId: "a", status: "pending" }),
      match({ challengerId: "a", opponentId: "b", winnerId: "a", status: "void" }),
      match({
        challengerId: "a",
        opponentId: "b",
        winnerId: "a",
        playedAt: "2026-10-31T23:00:00Z",
      }),
      match({
        challengerId: "a",
        opponentId: "b",
        winnerId: "a",
        playedAt: "2026-12-01T00:00:00Z",
      }),
    ];
    expect(matchesInWindow(ms, w)).toHaveLength(2);
  });

  it("uses the London date (BST just after midnight counts as the next day)", () => {
    const summer = { startsOn: "2026-07-01", endsOn: "2026-08-01" };
    const lateJune = match({
      challengerId: "a",
      opponentId: "b",
      winnerId: "a",
      playedAt: "2026-06-30T23:30:00Z",
    });
    expect(matchesInWindow([lateJune], summer)).toHaveLength(1);
  });

  it("handles an open-ended window", () => {
    expect(
      matchesInWindow(
        [
          match({
            challengerId: "a",
            opponentId: "b",
            winnerId: "a",
            playedAt: "2030-01-01T00:00:00Z",
          }),
        ],
        { startsOn: "2026-11-01", endsOn: null },
      ),
    ).toHaveLength(1);
  });
});

describe("computeStandings", () => {
  const rows = [row("a", 1), row("b", 2), row("c", 3), row("d", 4), row("x", 5, { active: false })];

  it("top of the ladder is the board order", () => {
    const s = computeStandings(rows, new Map(), []);
    expect(s.top.map((e) => e.playerId)).toEqual(["a", "b", "c"]);
    expect(s.top[0]).toMatchObject({ value: 1, detail: "#1 on the board" });
  });

  it("most improved = biggest climb from baseline", () => {
    const s = computeStandings(
      rows,
      new Map([
        ["a", 4],
        ["b", 3],
        ["c", 3],
        ["d", 1],
      ]),
      [],
    );
    expect(s.mostImproved.map((e) => [e.playerId, e.value])).toEqual([
      ["a", 3],
      ["b", 1],
    ]);
    expect(s.mostImproved[0]!.detail).toBe("Up 3 places (from #4 to #1)");
  });

  it("excludes players with no baseline and nobody who fell or stayed", () => {
    const s = computeStandings(rows, new Map([["d", 2]]), []);
    expect(s.mostImproved).toEqual([]);
  });

  it("breaks most-improved ties by fewer matches, then name", () => {
    const ms = [
      match({ challengerId: "a", opponentId: "c", winnerId: "a" }),
      match({ challengerId: "a", opponentId: "d", winnerId: "a" }),
    ];
    // a and b both climbed 2; a played 2 matches, b none → b first.
    const s = computeStandings(
      rows,
      new Map([
        ["a", 3],
        ["b", 4],
      ]),
      ms,
    );
    expect(s.mostImproved.map((e) => e.playerId)).toEqual(["b", "a"]);
    // c and d both climbed 1 with one match each → by name.
    const s2 = computeStandings(
      [row("c", 1), row("d", 2), row("e", 9)],
      new Map([
        ["c", 2],
        ["d", 3],
      ]),
      [
        match({ challengerId: "c", opponentId: "e", winnerId: "c" }),
        match({ challengerId: "d", opponentId: "e", winnerId: "d" }),
      ],
    );
    expect(s2.mostImproved.map((e) => e.playerId)).toEqual(["c", "d"]);
  });

  it("heroic fail = most losses, tie-break by smaller average margin, then name", () => {
    const ms = [
      match({
        challengerId: "c",
        opponentId: "a",
        winnerId: "a",
        challengerFrames: 0,
        opponentFrames: 3,
      }),
      match({
        challengerId: "c",
        opponentId: "b",
        winnerId: "b",
        challengerFrames: 1,
        opponentFrames: 3,
      }),
      match({
        challengerId: "d",
        opponentId: "a",
        winnerId: "a",
        challengerFrames: 2,
        opponentFrames: 3,
      }),
      match({
        challengerId: "d",
        opponentId: "b",
        winnerId: "b",
        challengerFrames: 2,
        opponentFrames: 3,
      }),
      match({
        challengerId: "b",
        opponentId: "a",
        winnerId: "a",
        challengerFrames: 2,
        opponentFrames: 3,
      }),
    ];
    const s = computeStandings(rows, new Map(), ms);
    // c and d both lost 2: d's average margin 1.0 beats c's 2.5. b lost 1.
    expect(s.heroicFail.map((e) => [e.playerId, e.value])).toEqual([
      ["d", 2],
      ["c", 2],
      ["b", 1],
    ]);
    expect(s.heroicFail[0]!.detail).toBe("2 losses, average margin 1.0 frames");
  });

  it("ignores inactive players in every category", () => {
    const ms = [match({ challengerId: "x", opponentId: "a", winnerId: "a" })];
    const s = computeStandings(rows, new Map([["x", 9]]), ms);
    expect(s.heroicFail).toEqual([]);
    expect(s.mostImproved).toEqual([]);
    expect(s.top.some((e) => e.playerId === "x")).toBe(false);
  });

  it("is empty for an empty window and an empty ladder", () => {
    expect(computeStandings(rows, new Map(), [])).toMatchObject({
      mostImproved: [],
      heroicFail: [],
    });
    expect(computeStandings([], new Map(), [])).toEqual({
      top: [],
      mostImproved: [],
      heroicFail: [],
    });
  });
});

describe("planSnapshot", () => {
  const rows = [row("a", 1), row("b", 2, { active: false }), row("c", 3)];

  it("snapshots active players for the date", () => {
    expect(planSnapshot(rows, "2026-11-28", false)).toEqual([
      { snapshot_date: "2026-11-28", player_id: "a", position: 1 },
      { snapshot_date: "2026-11-28", player_id: "c", position: 3 },
    ]);
  });

  it("does nothing when that date is already taken", () => {
    expect(planSnapshot(rows, "2026-11-28", true)).toBeNull();
  });
});
