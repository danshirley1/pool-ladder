import { describe, expect, it } from "vitest";
import { inactiveReportError, londonDate, parseReportForm, preselectOpponent } from "./report";

const ME = "11111111-1111-4111-8111-111111111111";
const OPP = "22222222-2222-4222-8222-222222222222";
const NOW = new Date("2026-11-28T18:00:00Z");

const valid = {
  opponentId: OPP,
  winner: "me",
  myFrames: "3",
  opponentFrames: "1",
  rules: "epa",
  playedOn: "2026-11-27",
};

const parse = (overrides: Record<string, unknown> = {}, myPlayerId = ME, now = NOW) =>
  parseReportForm({ ...valid, ...overrides }, { myPlayerId, now });

const firstMessage = (r: ReturnType<typeof parse>) =>
  r.success ? null : (r.error.issues[0]?.message ?? null);

describe("parseReportForm", () => {
  it("maps a valid form to the service input (me = player A)", () => {
    const r = parse();
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data).toEqual({
      playerAId: ME,
      playerBId: OPP,
      winnerId: ME,
      playerAFrames: 3,
      playerBFrames: 1,
      rules: "epa",
      playedAt: new Date("2026-11-27T12:00:00Z"),
    });
  });

  it("sets the opponent as winner when they won", () => {
    const r = parse({ winner: "opponent", myFrames: "2", opponentFrames: "5" });
    expect(r.success && r.data.winnerId).toBe(OPP);
  });

  it("accepts international rules and 0 frames for the loser", () => {
    const r = parse({ rules: "international", opponentFrames: "0" });
    expect(r.success).toBe(true);
  });

  it("accepts a FormData-like reader", () => {
    const fd = new Map(Object.entries(valid));
    const r = parseReportForm(
      { get: (k: string) => fd.get(k) ?? null },
      { myPlayerId: ME, now: NOW },
    );
    expect(r.success).toBe(true);
  });

  it("clamps today's date to now when noon hasn't happened yet", () => {
    const morning = new Date("2026-11-28T09:30:00Z");
    const r = parse({ playedOn: "2026-11-28" }, ME, morning);
    expect(r.success && r.data.playedAt).toEqual(morning);
  });

  it("uses noon UTC for today once noon has passed", () => {
    const r = parse({ playedOn: "2026-11-28" });
    expect(r.success && r.data.playedAt).toEqual(new Date("2026-11-28T12:00:00Z"));
  });

  it.each([
    ["blank", "", "Enter your frames as a whole number"],
    ["whitespace", "  ", "Enter your frames as a whole number"],
    ["negative", "-1", "Your frames can't be negative"],
    ["over 99", "100", "Your frames must be 99 or fewer"],
    ["decimal", "2.5", "Enter your frames as a whole number"],
    ["not a number", "three", "Enter your frames as a whole number"],
  ])("rejects %s frames", (_label, myFrames, message) => {
    expect(firstMessage(parse({ myFrames }))).toBe(message);
  });

  it("rejects blank opponent frames (not treated as 0)", () => {
    expect(firstMessage(parse({ opponentFrames: "" }))).toBe(
      "Enter your opponent's frames as a whole number",
    );
  });

  it("rejects a winner with fewer frames", () => {
    expect(firstMessage(parse({ winner: "me", myFrames: "1", opponentFrames: "3" }))).toBe(
      "Winner must have more frames",
    );
  });

  it("rejects a draw", () => {
    expect(firstMessage(parse({ myFrames: "2", opponentFrames: "2" }))).toBe(
      "Winner must have more frames",
    );
  });

  it("rejects a bad opponent id", () => {
    expect(firstMessage(parse({ opponentId: "not-a-uuid" }))).toBe("Pick your opponent");
  });

  it("rejects playing yourself", () => {
    expect(firstMessage(parse({ opponentId: ME }))).toBe("Pick two different players");
  });

  it("rejects a future date (bar time)", () => {
    expect(firstMessage(parse({ playedOn: "2026-11-29" }))).toBe(
      "The match date can't be in the future",
    );
  });

  it.each(["28/11/2026", "2026-02-30", "yesterday"])("rejects bad date %s", (playedOn) => {
    expect(parse({ playedOn }).success).toBe(false);
  });

  it("rejects unknown rules", () => {
    expect(firstMessage(parse({ rules: "snooker" }))).toBe("Pick the rules you played");
  });

  it("rejects an unknown winner value", () => {
    expect(firstMessage(parse({ winner: "both" }))).toBe("Pick who won");
  });

  it.each(["opponentId", "winner", "myFrames", "opponentFrames", "rules", "playedOn"])(
    "rejects a missing %s",
    (field) => {
      expect(parse({ [field]: undefined }).success).toBe(false);
      expect(parse({ [field]: null }).success).toBe(false);
    },
  );
});

describe("londonDate", () => {
  it("uses the bar's date, not UTC, after midnight in summer time", () => {
    expect(londonDate(new Date("2026-07-01T23:30:00Z"))).toBe("2026-07-02");
  });

  it("matches UTC in winter", () => {
    expect(londonDate(new Date("2026-12-01T23:30:00Z"))).toBe("2026-12-01");
  });
});

describe("inactiveReportError", () => {
  const me = { id: "me", active: true, isMe: true };
  const them = { id: "them", active: true };

  it("allows two active players", () => {
    expect(inactiveReportError("player", [me, them])).toBeNull();
  });

  it("refuses a player reporting while inactive", () => {
    expect(inactiveReportError("player", [{ ...me, active: false }, them])).toMatch(
      /You're marked inactive/,
    );
  });

  it("refuses a player reporting against an inactive opponent", () => {
    expect(inactiveReportError("player", [me, { ...them, active: false }])).toMatch(
      /That player is inactive/,
    );
  });

  it("lets staff enter results for inactive players", () => {
    expect(
      inactiveReportError("staff", [
        { id: "a", active: false },
        { id: "b", active: false },
      ]),
    ).toBeNull();
  });
});

describe("preselectOpponent", () => {
  const opponents = [{ playerId: OPP }, { playerId: "33333333-3333-4333-8333-333333333333" }];

  it("keeps an offered opponent", () => {
    expect(preselectOpponent(OPP, opponents)).toBe(OPP);
  });

  it("uses the first value of an array", () => {
    expect(preselectOpponent([OPP, "x"], opponents)).toBe(OPP);
  });

  it.each([undefined, null, "", ME, "not-a-uuid", "44444444-4444-4444-8444-444444444444"])(
    "ignores %j",
    (v) => {
      expect(preselectOpponent(v, opponents)).toBeNull();
    },
  );
});
