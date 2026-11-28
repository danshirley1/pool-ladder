import { describe, expect, it } from "vitest";
import { deadlineText, formatPlayedOn, groupMatches, scoreText, type MatchRaw } from "./matches";

const ME = { playerId: "p-me", userId: "u-me" };
const NOW = new Date("2026-11-28T18:00:00Z"); // Sat 28 Nov, 18:00 London (GMT)
const DAY = 24 * 60 * 60 * 1000;
const iso = (offsetDays: number) => new Date(NOW.getTime() + offsetDays * DAY).toISOString();

let n = 0;
const match = (o: Partial<MatchRaw> = {}): MatchRaw => ({
  id: `m${++n}`,
  challengerId: "p-me",
  opponentId: "p-ann",
  winnerId: "p-me",
  challengerFrames: 3,
  opponentFrames: 1,
  challengerName: "Me",
  opponentName: "Ann",
  status: "pending",
  playedAt: iso(-1),
  confirmBy: iso(6),
  reportedByUser: "u-me",
  reportedByStaff: false,
  ...o,
});

describe("groupMatches", () => {
  it("puts a pending result I reported in waitingForThem", () => {
    const inbox = groupMatches([match({ reportedByUser: "u-me" })], ME, NOW);
    expect(inbox.waitingForThem).toHaveLength(1);
    expect(inbox.waitingForYou).toHaveLength(0);
  });

  it("puts a pending result my opponent reported in waitingForYou", () => {
    const inbox = groupMatches([match({ reportedByUser: "u-ann" })], ME, NOW);
    expect(inbox.waitingForYou).toHaveLength(1);
    expect(inbox.waitingForThem).toHaveLength(0);
  });

  it("puts a staff-reported result against me in recent as confirmed", () => {
    const staffResult = match({
      status: "confirmed",
      reportedByStaff: true,
      reportedByUser: "u-staff",
      winnerId: "p-ann",
      challengerFrames: 1,
      opponentFrames: 3,
    });
    const inbox = groupMatches([staffResult], ME, NOW);
    expect(inbox.waitingForYou).toHaveLength(0);
    expect(inbox.waitingForThem).toHaveLength(0);
    expect(inbox.recent).toHaveLength(1);
    expect(inbox.recent[0]).toMatchObject({ status: "confirmed", result: "Lost", deadline: null });
  });

  it.each(["confirmed", "conceded", "disputed", "void"] as const)("puts %s in recent", (status) => {
    expect(groupMatches([match({ status })], ME, NOW).recent).toHaveLength(1);
  });

  it("ignores matches I'm not in", () => {
    const other = match({ challengerId: "p-bob", opponentId: "p-cat", winnerId: "p-bob" });
    const inbox = groupMatches([other], ME, NOW);
    expect([...inbox.waitingForYou, ...inbox.waitingForThem, ...inbox.recent]).toHaveLength(0);
  });

  it("limits recent to the newest N", () => {
    const rows = Array.from({ length: 12 }, (_, i) =>
      match({ status: "confirmed", playedAt: iso(-i - 1) }),
    );
    const recent = groupMatches(rows, ME, NOW).recent;
    expect(recent).toHaveLength(10);
    expect(recent[0]!.matchId).toBe(rows[0]!.id);
  });

  it("orders waitingForYou by deadline, soonest first", () => {
    const later = match({ reportedByUser: "u-ann", confirmBy: iso(5) });
    const sooner = match({ reportedByUser: "u-ann", confirmBy: iso(1) });
    expect(groupMatches([later, sooner], ME, NOW).waitingForYou.map((m) => m.matchId)).toEqual([
      sooner.id,
      later.id,
    ]);
  });

  it("shows the opponent and score from my side when I'm the opponent", () => {
    const m = match({
      challengerId: "p-ann",
      opponentId: "p-me",
      challengerName: "Ann",
      opponentName: "Me",
      winnerId: "p-me",
      challengerFrames: 2,
      opponentFrames: 4,
      reportedByUser: "u-ann",
    });
    expect(groupMatches([m], ME, NOW).waitingForYou[0]).toMatchObject({
      opponentName: "Ann",
      myFrames: 4,
      theirFrames: 2,
      score: "4–2",
      iWon: true,
      result: "Won",
    });
  });

  it("never exposes user ids in the view", () => {
    const inbox = groupMatches([match({ reportedByUser: "u-ann" })], ME, NOW);
    expect(JSON.stringify(inbox)).not.toMatch(/u-ann|u-me/);
  });
});

describe("deadlineText", () => {
  it("counts London calendar days", () => {
    expect(deadlineText(iso(3), NOW)).toBe("3 days left");
    expect(deadlineText(iso(1), NOW)).toBe("1 day left");
  });

  it("is due today later the same London day", () => {
    expect(deadlineText("2026-11-28T23:30:00Z", NOW)).toBe("due today");
  });

  it("is overdue once passed", () => {
    expect(deadlineText("2026-11-28T17:59:00Z", NOW)).toBe("overdue");
    expect(deadlineText(iso(-2), NOW)).toBe("overdue");
  });

  it("uses London dates across midnight in summer time", () => {
    const now = new Date("2026-07-01T22:30:00Z"); // 23:30 London, 1 Jul
    expect(deadlineText("2026-07-01T23:10:00Z", now)).toBe("1 day left"); // 00:10 London, 2 Jul
  });

  it("is empty for a bad date", () => {
    expect(deadlineText("nope", NOW)).toBe("");
  });
});

describe("display helpers", () => {
  it("shows my frames first", () => {
    expect(scoreText(3, 1)).toBe("3–1");
    expect(scoreText(0, 5)).toBe("0–5");
  });

  it("formats the played date in London", () => {
    expect(formatPlayedOn("2026-11-27T12:00:00Z")).toBe("Fri 27 Nov");
    expect(formatPlayedOn("2026-07-01T23:30:00Z")).toBe("Thu 2 Jul");
    expect(formatPlayedOn("bad")).toBe("");
  });
});
