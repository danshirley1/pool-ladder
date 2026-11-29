import { describe, expect, it } from "vitest";
import {
  encodeCursor,
  parseCursor,
  parseResultFilter,
  resultsHref,
  statusesFor,
  toPublicResultRow,
  toResultRow,
  type ResultRaw,
} from "./results";

describe("parseResultFilter", () => {
  it.each(["all", "confirmed", "waiting", "disputed"] as const)("accepts %s", (v) => {
    expect(parseResultFilter(v)).toBe(v);
  });

  it.each([undefined, null, "", "void", "CONFIRMED", "pending", "<script>"])(
    "falls back to all for %j",
    (v) => {
      expect(parseResultFilter(v)).toBe("all");
    },
  );

  it("uses the first value of an array", () => {
    expect(parseResultFilter(["disputed", "confirmed"])).toBe("disputed");
    expect(parseResultFilter(["nope", "confirmed"])).toBe("all");
    expect(parseResultFilter([])).toBe("all");
  });
});

describe("statusesFor", () => {
  it("treats conceded as confirmed and never includes void", () => {
    expect(statusesFor("confirmed")).toEqual(["confirmed", "conceded"]);
    expect(statusesFor("waiting")).toEqual(["pending"]);
    expect(statusesFor("disputed")).toEqual(["disputed"]);
    expect(statusesFor("all")).not.toContain("void");
  });
});

describe("cursor", () => {
  const c = { playedAt: "2026-11-27T12:00:00.000Z", id: "8a6f6f3e-2b1c-4d5e-9f00-0123456789ab" };

  it("round-trips", () => {
    expect(parseCursor(encodeCursor(c))).toEqual(c);
  });

  it("normalises a non-ISO timestamp on encode", () => {
    const enc = encodeCursor({ ...c, playedAt: "2026-11-27T12:00:00+00:00" });
    expect(parseCursor(enc)).toEqual(c);
  });

  it("survives URL encoding", () => {
    const href = resultsHref("confirmed", c);
    const before = new URL(href, "http://x").searchParams.get("before");
    expect(parseCursor(before)).toEqual(c);
  });

  it.each([
    undefined,
    null,
    "",
    "garbage",
    "2026-11-27T12:00:00.000Z",
    "2026-11-27T12:00:00.000Z~not-a-uuid",
    "not-a-date~8a6f6f3e-2b1c-4d5e-9f00-0123456789ab",
    "2026-11-27~8a6f6f3e-2b1c-4d5e-9f00-0123456789ab",
    "2026-11-27T12:00:00.000Z~8a6f6f3e-2b1c-4d5e-9f00-0123456789ab~x",
    "2026-11-27T12:00:00.000Z~8a6f6f3e-2b1c-4d5e-9f00-0123456789ab,id.gt.0",
  ])("rejects %j", (v) => {
    expect(parseCursor(v)).toBeNull();
  });

  it("uses the first value of an array", () => {
    expect(parseCursor([encodeCursor(c), "x"])).toEqual(c);
  });
});

describe("toResultRow", () => {
  const raw = (o: Partial<ResultRaw> = {}): ResultRaw => ({
    id: "m1",
    status: "confirmed",
    playedAt: "2026-11-27T12:00:00Z",
    rules: "epa",
    winnerId: "c",
    challengerId: "c",
    opponentId: "o",
    challengerFrames: 3,
    opponentFrames: 1,
    challengerName: "Cat",
    opponentName: "Oli",
    winnerMove: { from: 5, to: 3 },
    ...o,
  });

  it("labels void clearly with no movement (staff list only)", () => {
    expect(toResultRow(raw({ status: "void" }))).toMatchObject({
      status: "void",
      statusLabel: "Void",
      tone: "void",
      movement: null,
    });
  });

  it("shows winner vs loser with their frames", () => {
    expect(toResultRow(raw())).toMatchObject({
      winnerName: "Cat",
      loserName: "Oli",
      winnerFrames: 3,
      loserFrames: 1,
      rules: "EPA",
      playedOn: "Fri 27 Nov",
    });
  });

  it("handles the opponent winning", () => {
    const r = toResultRow(
      raw({ winnerId: "o", challengerFrames: 2, opponentFrames: 4, winnerMove: null }),
    );
    expect(r).toMatchObject({
      winnerName: "Oli",
      loserName: "Cat",
      winnerFrames: 4,
      loserFrames: 2,
    });
  });

  it("labels conceded as confirmed-not-in-time", () => {
    expect(toResultRow(raw({ status: "conceded" }))).toMatchObject({
      statusLabel: "Conceded (not confirmed in time)",
      tone: "confirmed",
    });
  });

  it.each([
    ["confirmed", "Confirmed", "confirmed"],
    ["pending", "Waiting for confirmation", "waiting"],
    ["disputed", "Disputed", "disputed"],
  ] as const)("labels %s", (status, label, tone) => {
    expect(toResultRow(raw({ status }))).toMatchObject({ statusLabel: label, tone });
  });

  it("describes the winner's move for settled results", () => {
    expect(toResultRow(raw()).movement).toBe("Cat moved up from #5 to #3");
    expect(toResultRow(raw({ status: "conceded" })).movement).toBe("Cat moved up from #5 to #3");
  });

  it("omits movement when not settled, not recorded, or no change", () => {
    expect(toResultRow(raw({ status: "pending" })).movement).toBeNull();
    expect(toResultRow(raw({ winnerMove: null })).movement).toBeNull();
    expect(toResultRow(raw({ winnerMove: { from: 2, to: 2 } })).movement).toBeNull();
    expect(toResultRow(raw({ winnerMove: { from: null, to: 2 } })).movement).toBeNull();
  });
});

describe("resultsHref", () => {
  it("omits the default filter", () => {
    expect(resultsHref("all")).toBe("/results");
    expect(resultsHref("waiting")).toBe("/results?status=waiting");
  });
});

describe("toPublicResultRow", () => {
  const raw = (o: Partial<ResultRaw> = {}): ResultRaw => ({
    id: "m1",
    status: "disputed",
    playedAt: "2026-11-27T12:00:00Z",
    rules: "epa",
    winnerId: "c",
    challengerId: "c",
    opponentId: "o",
    challengerFrames: 7,
    opponentFrames: 5,
    challengerName: "Catriona",
    opponentName: "Oliver",
    winnerMove: { from: 5, to: 3 },
    ...o,
  });

  it("redacts disputed rows: no names, no scores, no movement", () => {
    const row = toPublicResultRow(raw(), true);
    expect(row).toEqual({
      id: "m1",
      redacted: true,
      title: "A disputed result",
      playedOn: "Fri 27 Nov",
      status: "disputed",
      statusLabel: "Disputed",
      tone: "disputed",
    });
    const json = JSON.stringify(row);
    expect(json).not.toMatch(/Catriona|Oliver/);
    expect(json).not.toMatch(/7–5|5–7|Frames|movement/);
  });

  it("shows disputed rows in full when the flag is off", () => {
    expect(toPublicResultRow(raw(), false)).toMatchObject({
      redacted: false,
      winnerName: "Catriona",
      loserName: "Oliver",
      winnerFrames: 7,
      loserFrames: 5,
    });
  });

  it.each(["confirmed", "conceded", "pending"] as const)("leaves %s rows unchanged", (status) => {
    const row = toPublicResultRow(raw({ status }), true);
    expect(row).toMatchObject({ redacted: false, winnerName: "Catriona", winnerFrames: 7 });
  });
});
