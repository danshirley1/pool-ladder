import { describe, expect, it } from "vitest";
import type { BoardRow } from "@/server/ladder/board";
import { formatLastPlayed, toBoardView } from "./view-model";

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
    const view = toBoardView({ rows, challengeable: [], me: null }, NOW);
    expect(view.map((r) => r.playerId)).toEqual(["a", "c", "d"]);
  });

  it("flags the signed-in player and challengeable rows", () => {
    const view = toBoardView({ rows, challengeable: ["a", "c"], me: "d" }, NOW);
    expect(view.find((r) => r.playerId === "d")).toMatchObject({
      isMe: true,
      challengeable: false,
    });
    expect(view.filter((r) => r.challengeable).map((r) => r.playerId)).toEqual(["a", "c"]);
    expect(view.filter((r) => r.isMe)).toHaveLength(1);
  });

  it("marks nobody as me when logged out", () => {
    const view = toBoardView({ rows, challengeable: [], me: null }, NOW);
    expect(view.some((r) => r.isMe)).toBe(false);
  });

  it("formats last played and carries the managed flag", () => {
    const view = toBoardView({ rows, challengeable: [], me: null }, NOW);
    expect(view[0]).toMatchObject({ playerId: "a", lastPlayed: "Yesterday", managed: false });
    expect(view[1]).toMatchObject({ playerId: "c", lastPlayed: "—", managed: true });
  });
});
