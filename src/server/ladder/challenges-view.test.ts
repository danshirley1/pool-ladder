import { describe, expect, it } from "vitest";
import { groupChallenges, type ChallengeRaw } from "./challenges-view";

const ME = "p-me";
const NOW = new Date("2026-11-28T18:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const iso = (d: number) => new Date(NOW.getTime() + d * DAY).toISOString();

let n = 0;
const ch = (o: Partial<ChallengeRaw> = {}): ChallengeRaw => ({
  id: `c${++n}`,
  challengerId: ME,
  opponentId: "p-ann",
  challengerName: "Me",
  opponentName: "Ann",
  status: "open",
  issuedAt: iso(-1),
  playBy: iso(6),
  closedAt: null,
  ...o,
});

describe("groupChallenges", () => {
  it("splits open challenges by direction", () => {
    const mine = ch();
    const theirs = ch({
      challengerId: "p-bob",
      challengerName: "Bob",
      opponentId: ME,
      opponentName: "Me",
    });
    const inbox = groupChallenges([mine, theirs], ME, NOW);
    expect(inbox.youChallenged.map((c) => c.challengeId)).toEqual([mine.id]);
    expect(inbox.challengedYou.map((c) => c.challengeId)).toEqual([theirs.id]);
    expect(inbox.youChallenged[0]).toMatchObject({ otherName: "Ann", iChallenged: true });
    expect(inbox.challengedYou[0]).toMatchObject({
      otherId: "p-bob",
      otherName: "Bob",
      iChallenged: false,
    });
  });

  it("orders open challenges by play-by, soonest first", () => {
    const later = ch({ playBy: iso(5) });
    const sooner = ch({ playBy: iso(1) });
    expect(
      groupChallenges([later, sooner], ME, NOW).youChallenged.map((c) => c.challengeId),
    ).toEqual([sooner.id, later.id]);
  });

  it.each(["played", "forfeited", "withdrawn"] as const)("puts %s in recent", (status) => {
    const inbox = groupChallenges([ch({ status, closedAt: iso(-1) })], ME, NOW);
    expect(inbox.recent).toHaveLength(1);
    expect(inbox.recent[0]).toMatchObject({ status, countdown: null });
    expect(inbox.youChallenged).toHaveLength(0);
  });

  it("limits recent to the newest 10 by closed date", () => {
    const rows = Array.from({ length: 12 }, (_, i) =>
      ch({ status: "played", closedAt: iso(-i - 1) }),
    );
    const recent = groupChallenges(rows, ME, NOW).recent;
    expect(recent).toHaveLength(10);
    expect(recent[0]!.challengeId).toBe(rows[0]!.id);
  });

  it("ignores challenges I'm not in", () => {
    const other = ch({ challengerId: "p-bob", opponentId: "p-cat" });
    const inbox = groupChallenges([other], ME, NOW);
    expect([...inbox.youChallenged, ...inbox.challengedYou, ...inbox.recent]).toHaveLength(0);
  });
});

describe("countdown text", () => {
  it.each([
    [iso(3), "3 days left"],
    [iso(1), "1 day left"],
    ["2026-11-28T23:59:59.999Z", "due today"],
    [iso(-1), "overdue"],
  ])("play by %s → %s", (playBy, text) => {
    expect(groupChallenges([ch({ playBy })], ME, NOW).youChallenged[0]!.countdown).toBe(text);
  });
});
