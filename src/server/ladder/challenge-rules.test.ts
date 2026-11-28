import { describe, expect, it } from "vitest";
import type { BoardRow } from "./board";
import {
  addCalendarDays,
  challengeDates,
  challengeEligibility,
  londonWallTime,
} from "./challenge-rules";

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
const ladder = (n: number) => Array.from({ length: n }, (_, i) => row(`p${i + 1}`, i + 1));

describe("challengeEligibility", () => {
  const rows = ladder(8);

  it("allows 1–3 places above", () => {
    for (const target of ["p2", "p3", "p4"]) {
      expect(challengeEligibility(rows, "p5", target)).toEqual({ ok: true });
    }
  });

  it("rejects more than 3 places above, and anyone below", () => {
    expect(challengeEligibility(rows, "p5", "p1")).toMatchObject({
      ok: false,
      code: "too_far_apart",
      message: "You can only challenge players up to three places above you",
    });
    expect(challengeEligibility(rows, "p5", "p6")).toMatchObject({ code: "too_far_apart" });
  });

  it("rejects challenging yourself", () => {
    expect(challengeEligibility(rows, "p5", "p5")).toMatchObject({ code: "invalid" });
  });

  it("rejects a challenger who isn't on the ladder", () => {
    expect(challengeEligibility(rows, "nobody", "p1")).toMatchObject({ code: "forbidden" });
  });

  it("rejects an opponent who isn't on the ladder", () => {
    expect(challengeEligibility(rows, "p5", "nobody")).toMatchObject({ code: "not_found" });
  });

  it("rejects an inactive challenger or opponent", () => {
    const inactiveMe = rows.map((r) => (r.playerId === "p5" ? { ...r, active: false } : r));
    expect(challengeEligibility(inactiveMe, "p5", "p4")).toMatchObject({
      code: "forbidden",
      message: expect.stringContaining("inactive"),
    });
    const inactiveThem = rows.map((r) => (r.playerId === "p4" ? { ...r, active: false } : r));
    expect(challengeEligibility(inactiveThem, "p5", "p4")).toMatchObject({
      code: "invalid",
      message: "P4 isn't active at the moment",
    });
  });

  it("rejects an existing open challenge between the pair (either direction)", () => {
    const mine = rows.map((r) => (r.playerId === "p5" ? { ...r, openChallengeWith: ["p3"] } : r));
    expect(challengeEligibility(mine, "p5", "p3")).toMatchObject({
      code: "invalid",
      message: "You already have an open challenge with P3",
    });
    const theirs = rows.map((r) => (r.playerId === "p3" ? { ...r, openChallengeWith: ["p5"] } : r));
    expect(challengeEligibility(theirs, "p5", "p3")).toMatchObject({ code: "invalid" });
  });

  it("counts places in board order across gaps", () => {
    const gappy = [row("a", 1), row("b", 4), row("c", 9), row("d", 20), row("e", 30)];
    expect(challengeEligibility(gappy, "e", "b")).toEqual({ ok: true });
    expect(challengeEligibility(gappy, "e", "a")).toMatchObject({ code: "too_far_apart" });
  });
});

describe("challengeEligibility with provisional flags", () => {
  const busy = ladder(5).map((r) =>
    r.playerId === "p3"
      ? { ...r, openChallengeWith: ["p1"] }
      : r.playerId === "p1"
        ? { ...r, openChallengeWith: ["p3"] }
        : r,
  );

  it("Q9 default: refuses a target busy with another challenge, with a friendly message", () => {
    expect(challengeEligibility(busy, "p5", "p3")).toEqual({
      ok: false,
      code: "invalid",
      message: "P3 already has an open challenge",
    });
  });

  it("Q9 flag true: allows it", () => {
    expect(
      challengeEligibility(busy, "p5", "p3", 3, {
        inactiveCountInChallengeWindow: false,
        allowChallengeWhenTargetHasOpenChallenge: true,
      }),
    ).toEqual({ ok: true });
  });

  it("Q8: agrees with the widened window by default, and not with the legacy flag", () => {
    const rows = ladder(6).map((r) => (r.playerId === "p4" ? { ...r, active: false } : r));
    expect(challengeEligibility(rows, "p6", "p2")).toEqual({ ok: true });
    expect(
      challengeEligibility(rows, "p6", "p2", 3, {
        inactiveCountInChallengeWindow: true,
        allowChallengeWhenTargetHasOpenChallenge: false,
      }),
    ).toMatchObject({ code: "too_far_apart" });
  });
});

describe("London date maths", () => {
  it("adds calendar days across month ends", () => {
    expect(addCalendarDays("2026-11-28", 7)).toBe("2026-12-05");
    expect(addCalendarDays("2026-02-27", 2)).toBe("2026-03-01");
  });

  it("converts London wall time in winter (GMT) and summer (BST)", () => {
    expect(londonWallTime("2026-12-05", 10).toISOString()).toBe("2026-12-05T10:00:00.000Z");
    expect(londonWallTime("2026-07-05", 10).toISOString()).toBe("2026-07-05T09:00:00.000Z");
  });

  it("handles the clock-change days", () => {
    // BST starts 29 Mar 2026 at 01:00 UTC; ends 25 Oct 2026 at 01:00 UTC.
    expect(londonWallTime("2026-03-29", 10).toISOString()).toBe("2026-03-29T09:00:00.000Z");
    expect(londonWallTime("2026-10-25", 10).toISOString()).toBe("2026-10-25T10:00:00.000Z");
  });
});

describe("challengeDates", () => {
  it("plays by the end of the London day N days later, reminders at 10:00", () => {
    const now = new Date("2026-11-28T18:00:00Z");
    const { playBy, reminders } = challengeDates(now, 7, [3, 6]);
    expect(playBy.toISOString()).toBe("2026-12-05T23:59:59.999Z");
    expect(reminders.map((r) => r.toISOString())).toEqual([
      "2026-12-01T10:00:00.000Z",
      "2026-12-04T10:00:00.000Z",
    ]);
  });

  it("uses London's date, not UTC's, just after midnight in summer", () => {
    // 23:30 UTC on 1 Jul is 00:30 BST on 2 Jul.
    const { playBy, reminders } = challengeDates(new Date("2026-07-01T23:30:00Z"), 7, [3]);
    expect(playBy.toISOString()).toBe("2026-07-09T22:59:59.999Z");
    expect(reminders[0]!.toISOString()).toBe("2026-07-05T09:00:00.000Z");
  });

  it("drops reminders on or after the deadline", () => {
    const { reminders } = challengeDates(new Date("2026-11-28T18:00:00Z"), 3, [3, 6]);
    expect(reminders.map((r) => r.toISOString())).toEqual(["2026-12-01T10:00:00.000Z"]);
    expect(challengeDates(new Date("2026-11-28T18:00:00Z"), 2, [3, 6]).reminders).toEqual([]);
  });
});
