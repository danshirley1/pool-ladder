import { describe, expect, it } from "vitest";
import type { BoardRow } from "@/server/ladder/board";
import { formatLastPlayed, toBoardResponse, toBoardView } from "./view-model";

const NOW = Date.parse("2026-11-28T18:00:00Z");
const daysAgo = (d: number) => new Date(NOW - d * 24 * 60 * 60 * 1000).toISOString();

describe("formatLastPlayed", () => {
  it.each([
    [null, "—"],
    [undefined, "—"],
    ["", "—"],
    ["not a date", "—"],
  ])("shows a dash for %j", (iso, expected) => {
    expect(formatLastPlayed(iso, NOW)).toBe(expected);
  });

  it.each([
    [0, "Today"],
    [0.5, "Today"],
    [1, "Yesterday"],
    [2, "2 days ago"],
    [13, "13 days ago"],
    [14, "2 weeks ago"],
    [59, "8 weeks ago"],
    [60, "2 months ago"],
    [364, "12 months ago"],
    [365, "Over a year ago"],
  ])("%d days ago → %s", (d, expected) => {
    expect(formatLastPlayed(daysAgo(d), NOW)).toBe(expected);
  });

  it("treats a future timestamp (clock skew) as today", () => {
    expect(formatLastPlayed(daysAgo(-1), NOW)).toBe("Today");
  });
});

describe("toBoardView", () => {
  const row = (id: string, position: number, extra: Partial<BoardRow> = {}): BoardRow => ({
    playerId: id,
    displayName: `Player ${id}`,
    position,
    managed: false,
    active: true,
    lastPlayedAt: null,
    openChallengeWith: [],
    ...extra,
  });

  const rows = [
    row("c", 3, { managed: true }),
    row("a", 1, { lastPlayedAt: daysAgo(1) }),
    row("x", 2, { active: false }),
    row("d", 4),
  ];

  it("keeps active players only, ordered by position", () => {
    const view = toBoardView(toBoardResponse(rows, null, []), NOW);
    expect(view.map((r) => r.playerId)).toEqual(["a", "c", "d"]);
  });

  it("shows 1..n among active players; stored positions with gaps don't leave holes", () => {
    const res = toBoardResponse(
      [row("priya", 1, { active: false }), row("mo", 2), row("jess", 3), row("bob", 7)],
      null,
      [],
    );
    expect(res.rows.map((r) => [r.playerId, r.position])).toEqual([
      ["mo", 1],
      ["jess", 2],
      ["bob", 3],
    ]);
  });

  it("flags the signed-in player and challengeable rows", () => {
    const view = toBoardView(toBoardResponse(rows, "d", ["a", "c"]), NOW);
    expect(view.find((r) => r.playerId === "d")).toMatchObject({
      isMe: true,
      challengeable: false,
    });
    expect(view.filter((r) => r.challengeable).map((r) => r.playerId)).toEqual(["a", "c"]);
    expect(view.filter((r) => r.isMe)).toHaveLength(1);
  });

  it("marks nobody as me when logged out", () => {
    const view = toBoardView(toBoardResponse(rows, null, []), NOW);
    expect(view.some((r) => r.isMe)).toBe(false);
  });

  it("formats last played and carries the managed flag", () => {
    const view = toBoardView(toBoardResponse(rows, null, []), NOW);
    expect(view[0]).toMatchObject({ playerId: "a", lastPlayed: "Yesterday", managed: false });
    expect(view[1]).toMatchObject({ playerId: "c", lastPlayed: "—", managed: true });
  });
});

describe("toBoardView challengeOpen", () => {
  const row = (id: string, position: number, open: string[] = []): BoardRow => ({
    playerId: id,
    displayName: id,
    position,
    managed: false,
    active: true,
    lastPlayedAt: null,
    openChallengeWith: open,
  });

  it("flags players I have an open challenge with, either direction", () => {
    const rows = [row("a", 1, ["me"]), row("b", 2), row("c", 3), row("me", 4, ["c"])];
    const view = toBoardView(toBoardResponse(rows, "me", ["b"]), NOW);
    const open = Object.fromEntries(view.map((r) => [r.playerId, r.challengeOpen]));
    expect(open).toEqual({ a: true, b: false, c: true, me: false });
  });

  it("flags nothing when logged out", () => {
    const rows = [row("a", 1, ["b"]), row("b", 2, ["a"])];
    expect(toBoardView(toBoardResponse(rows, null, []), NOW).some((r) => r.challengeOpen)).toBe(
      false,
    );
  });
});

describe("toBoardResponse", () => {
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

  it("sends active rows only, without challenge pairings", () => {
    const res = toBoardResponse(
      [row("a", 1, { openChallengeWith: ["b"] }), row("x", 2, { active: false }), row("b", 3)],
      null,
      [],
    );
    expect(res.rows.map((r) => r.playerId)).toEqual(["a", "b"]);
    expect(JSON.stringify(res)).not.toContain("openChallengeWith");
    expect(res.rows.every((r) => r.challengeOpen === false)).toBe(true);
  });

  it("keeps me and challengeable", () => {
    const res = toBoardResponse([row("a", 1), row("me", 2)], "me", new Set(["a"]));
    expect(res.me).toBe("me");
    expect(res.challengeable).toEqual(["a"]);
  });
});
