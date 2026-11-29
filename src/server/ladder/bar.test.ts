import { describe, expect, it } from "vitest";
import {
  barChallenges,
  barLadder,
  barPrizes,
  barResults,
  paginate,
  splitColumns,
  updatedAtText,
} from "./bar";
import type { BoardRow } from "./board";
import type { ResultRaw } from "./results";

const NOW = new Date("2026-11-28T18:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const iso = (d: number) => new Date(NOW.getTime() + d * DAY).toISOString();
const n = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

describe("splitColumns", () => {
  it("keeps up to 16 in one column", () => {
    expect(splitColumns(n(16))).toHaveLength(1);
    expect(splitColumns([])).toEqual([[]]);
  });

  it("splits more than 16 into two balanced columns, left gets the extra", () => {
    const [l, r] = splitColumns(n(17));
    expect(l).toHaveLength(9);
    expect(r).toHaveLength(8);
    expect([...l!, ...r!]).toEqual(n(17));
    const [l2, r2] = splitColumns(n(30));
    expect([l2!.length, r2!.length]).toEqual([15, 15]);
  });
});

describe("paginate", () => {
  it("returns one page when it fits", () => {
    expect(paginate(n(32))).toHaveLength(1);
    expect(paginate([])).toEqual([[]]);
  });

  it("splits into pages of 32", () => {
    const pages = paginate(n(70));
    expect(pages.map((p) => p.length)).toEqual([32, 32, 6]);
  });
});

describe("barLadder", () => {
  it("lists active players by position, names only", () => {
    const row = (id: string, position: number, active = true): BoardRow => ({
      playerId: id,
      displayName: id.toUpperCase(),
      position,
      managed: false,
      active,
      lastPlayedAt: null,
      openChallengeWith: ["secret"],
    });
    const out = barLadder([row("b", 2), row("x", 3, false), row("a", 1)]);
    expect(out).toEqual([
      { playerId: "a", position: 1, name: "A", managed: false },
      { playerId: "b", position: 2, name: "B", managed: false },
    ]);
    expect(JSON.stringify(out)).not.toContain("secret");
  });

  it("numbers active players 1..n when stored position 1 is inactive", () => {
    const row = (id: string, position: number, active = true): BoardRow => ({
      playerId: id,
      displayName: id,
      position,
      managed: false,
      active,
      lastPlayedAt: null,
      openChallengeWith: [],
    });
    const out = barLadder([row("priya", 1, false), row("mo", 2), row("jess", 3), row("bob", 8)]);
    expect(out.map((r) => [r.playerId, r.position])).toEqual([
      ["mo", 1],
      ["jess", 2],
      ["bob", 3],
    ]);
  });
});

describe("barChallenges", () => {
  const c = (id: string, playBy: string) => ({
    id,
    challengerName: `C${id}`,
    opponentName: `O${id}`,
    playBy,
  });

  it("orders by deadline and shows days left", () => {
    const out = barChallenges([c("1", iso(5)), c("2", iso(1)), c("3", iso(-1))], NOW);
    expect(out.map((x) => [x.id, x.daysLeft])).toEqual([
      ["3", "overdue"],
      ["2", "1 day left"],
      ["1", "5 days left"],
    ]);
    expect(out[0]).toMatchObject({ challenger: "C3", opponent: "O3" });
  });

  it("caps the panel at 6", () => {
    expect(
      barChallenges(
        n(9).map((i) => c(String(i), iso(i))),
        NOW,
      ),
    ).toHaveLength(6);
  });

  it("says due today later the same London day", () => {
    expect(barChallenges([c("1", "2026-11-28T23:59:59Z")], NOW)[0]!.daysLeft).toBe("due today");
  });
});

describe("barResults", () => {
  let k = 0;
  const r = (status: ResultRaw["status"]): ResultRaw => ({
    id: `m${++k}`,
    status,
    playedAt: "2026-11-27T12:00:00Z",
    rules: "epa",
    winnerId: "a",
    challengerId: "a",
    opponentId: "b",
    challengerFrames: 3,
    opponentFrames: 1,
    challengerName: "Amy",
    opponentName: "Bob",
    winnerMove: null,
  });

  it("keeps confirmed/conceded only, capped at 5", () => {
    const rows = [r("pending"), r("disputed"), ...n(7).map(() => r("confirmed")), r("conceded")];
    const out = barResults(rows);
    expect(out).toHaveLength(5);
    expect(out[0]).toEqual({
      id: rows[2]!.id,
      winner: "Amy",
      loser: "Bob",
      score: "3–1",
      playedOn: "Fri 27 Nov",
    });
  });
});

describe("barPrizes", () => {
  it("shows each category's leader or none", () => {
    const entry = (name: string) => ({ playerId: name, name, value: 1, detail: `${name} detail` });
    expect(
      barPrizes({
        top: [entry("Amy"), entry("Bob")],
        mostImproved: [],
        heroicFail: [entry("Cat")],
      }),
    ).toEqual([
      { title: "Top of the ladder", leader: "Amy", detail: "Amy detail" },
      { title: "Most improved", leader: null, detail: null },
      { title: "Heroic fail", leader: "Cat", detail: "Cat detail" },
    ]);
  });
});

describe("updatedAtText", () => {
  it("formats London time", () => {
    expect(updatedAtText(new Date("2026-11-28T18:05:00Z"))).toBe("18:05");
    expect(updatedAtText(new Date("2026-07-01T18:05:00Z"))).toBe("19:05");
  });
});
