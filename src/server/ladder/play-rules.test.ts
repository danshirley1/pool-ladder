import { describe, expect, it } from "vitest";
import type { PlayInvite } from "@/lib/ladder/play-invite";
import type { BoardRow } from "./board";
import { createInviteRegistry } from "./play-invites";
import {
  decideConfirm,
  deriveInviteState,
  inviteUsage,
  playablePartners,
  type InviteUsage,
} from "./play-rules";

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
const NOW = 1_800_000_000_000;
const invite = (o: Partial<PlayInvite> = {}): PlayInvite => ({
  v: 1,
  i: "p5",
  p: "p3",
  n: "nonce",
  iat: NOW - 1000,
  exp: NOW + 60_000,
  ...o,
});

describe("playablePartners", () => {
  it("includes players I could challenge or who could challenge me (both directions)", () => {
    const { partners } = playablePartners(ladder(9), "p5");
    expect(partners.map((r) => r.playerId)).toEqual(["p2", "p3", "p4", "p6", "p7", "p8"]);
  });

  it("excludes managed and inactive players", () => {
    const rows = ladder(7).map((r) =>
      r.playerId === "p4"
        ? { ...r, managed: true }
        : r.playerId === "p6"
          ? { ...r, active: false }
          : r,
    );
    expect(playablePartners(rows, "p5").partners.map((r) => r.playerId)).toEqual([
      "p2",
      "p3",
      "p7",
    ]); // p4 (managed) still counts as a place, so p1 is 4 up
  });

  it("puts a pair with an open challenge in 'already set up'", () => {
    const rows = ladder(6).map((r) =>
      r.playerId === "p5"
        ? { ...r, openChallengeWith: ["p3"] }
        : r.playerId === "p3"
          ? { ...r, openChallengeWith: ["p5"] }
          : r,
    );
    const out = playablePartners(rows, "p5");
    expect(out.alreadySet.map((r) => r.playerId)).toEqual(["p3"]);
    expect(out.partners.map((r) => r.playerId)).not.toContain("p3");
  });

  it("is empty when I'm not on the ladder", () => {
    expect(playablePartners(ladder(3), "nobody")).toEqual({ partners: [], alreadySet: [] });
  });
});

describe("decideConfirm", () => {
  const rows = ladder(8);
  const NONE: InviteUsage = { used: null, openId: null };
  const base = { rows, actorPlayerId: "p3", usage: NONE, now: NOW };

  it("starts with the inviter as challenger when the inviter is below", () => {
    expect(decideConfirm({ ...base, invite: invite({ i: "p5", p: "p3" }) })).toEqual({
      kind: "start",
      challengerId: "p5",
      opponentId: "p3",
    });
  });

  it("starts with the partner as challenger when the inviter is above", () => {
    expect(
      decideConfirm({ ...base, actorPlayerId: "p5", invite: invite({ i: "p3", p: "p5" }) }),
    ).toEqual({ kind: "start", challengerId: "p5", opponentId: "p3" });
  });

  it("refuses an expired invite", () => {
    expect(decideConfirm({ ...base, invite: invite({ exp: NOW }) })).toMatchObject({
      kind: "error",
      message: "This invite has expired. Ask P5 to start again.",
    });
  });

  it("refuses confirming your own invite", () => {
    expect(decideConfirm({ ...base, actorPlayerId: "p5", invite: invite() })).toMatchObject({
      kind: "error",
      message: "You can't confirm your own invite — show it to P3.",
    });
  });

  it("refuses the wrong player", () => {
    expect(decideConfirm({ ...base, actorPlayerId: "p4", invite: invite() })).toMatchObject({
      kind: "error",
      code: "forbidden",
      message: "This invite is for someone else.",
    });
  });

  it("treats a double confirm as 'already', never a second start", () => {
    expect(
      decideConfirm({ ...base, usage: { used: null, openId: "c1" }, invite: invite() }),
    ).toEqual({
      kind: "already",
      challengeId: "c1",
    });
  });

  it.each([
    [
      "the partner is inactive",
      rows.map((r) => (r.playerId === "p3" ? { ...r, active: false } : r)),
      /isn't active/,
    ],
    ["they're out of the window", rows, /up to three places/],
    [
      "the partner has an open challenge with a third player (Q9)",
      rows.map((r) =>
        r.playerId === "p3"
          ? { ...r, openChallengeWith: ["p1"] }
          : r.playerId === "p1"
            ? { ...r, openChallengeWith: ["p3"] }
            : r,
      ),
      /already has an open challenge/,
    ],
  ])("refuses when %s", (_label, rs, message) => {
    const inv = _label.includes("window") ? invite({ i: "p8", p: "p3" }) : invite();
    expect(decideConfirm({ ...base, rows: rs, invite: inv })).toMatchObject({
      kind: "error",
      message: expect.stringMatching(message),
    });
  });

  it("refuses when the partner became ineligible between invite and confirm", () => {
    // Invite made when p5 and p3 were 2 apart; p3 has since climbed to the top with others below.
    const moved = [
      row("p3", 1),
      row("p1", 2),
      row("p2", 3),
      row("p4", 4),
      row("p6", 5),
      row("p5", 6),
    ];
    expect(decideConfirm({ ...base, rows: moved, invite: invite() })).toMatchObject({
      kind: "error",
      message: expect.stringMatching(/^This game is no longer possible: You can only challenge/),
    });
  });
});

describe("invite registry", () => {
  it("rejects a cancelled nonce", () => {
    const reg = createInviteRegistry();
    reg.issue("p5", "n1", NOW + 60_000, NOW);
    expect(reg.isLive("p5", "n1", NOW)).toBe(true);
    reg.revoke("n1", NOW + 60_000);
    expect(reg.isLive("p5", "n1", NOW)).toBe(false);
    expect(reg.isRevoked("n1", NOW)).toBe(true);
  });

  it("supersedes an inviter's previous invite", () => {
    const reg = createInviteRegistry();
    reg.issue("p5", "old", NOW + 60_000, NOW);
    reg.issue("p5", "new", NOW + 60_000, NOW);
    expect(reg.isLive("p5", "old", NOW)).toBe(false);
    expect(reg.isRevoked("old", NOW)).toBe(false);
    expect(reg.isLive("p5", "new", NOW)).toBe(true);
    expect(reg.isLive("p6", "other", NOW)).toBe(true);
  });

  it("prunes expired entries", () => {
    const reg = createInviteRegistry();
    reg.issue("p5", "n1", NOW + 1000, NOW);
    reg.revoke("n1", NOW + 1000);
    expect(reg.isRevoked("n1", NOW + 1000)).toBe(false);
    // Latest-nonce record pruned too, so an old token doesn't block anything later.
    expect(reg.isLive("p5", "n2", NOW + 1000)).toBe(true);
  });
});

describe("invite reuse (confirm, close, confirm again)", () => {
  const rows = ladder(8);
  const inv = invite(); // iat = NOW - 1000
  const at = (ms: number) => new Date(ms).toISOString();

  it("counts any challenge since the invite, whatever its status", () => {
    for (const status of ["open", "played", "withdrawn", "forfeited"]) {
      const u = inviteUsage([{ id: "c1", status, issuedAt: at(NOW) }], inv);
      expect(u.used).toEqual({ id: "c1", open: status === "open" });
    }
  });

  it("ignores older closed challenges, but notes an older open one", () => {
    const older = [
      { id: "old-closed", status: "played", issuedAt: at(NOW - 86_400_000) },
      { id: "old-open", status: "open", issuedAt: at(NOW - 60_000) },
    ];
    expect(inviteUsage(older, inv)).toEqual({ used: null, openId: "old-open" });
    expect(inviteUsage(older.slice(0, 1), inv)).toEqual({ used: null, openId: null });
  });

  it("a settled game can't be restarted with the same token", () => {
    const usage = inviteUsage([{ id: "c1", status: "played", issuedAt: at(NOW) }], inv);
    expect(
      decideConfirm({ rows, invite: inv, actorPlayerId: "p3", usage, now: NOW + 5000 }),
    ).toEqual({
      kind: "already",
      challengeId: "c1",
    });
  });

  it("says 'already' rather than 'expired' when a used token is rescanned later", () => {
    const usage = inviteUsage([{ id: "c1", status: "withdrawn", issuedAt: at(NOW) }], inv);
    expect(
      decideConfirm({ rows, invite: inv, actorPlayerId: "p3", usage, now: inv.exp + 1 }),
    ).toMatchObject({
      kind: "already",
    });
  });

  it("still refuses the wrong player or own invite even when used", () => {
    const usage = inviteUsage([{ id: "c1", status: "played", issuedAt: at(NOW) }], inv);
    expect(
      decideConfirm({ rows, invite: inv, actorPlayerId: "p4", usage, now: NOW }),
    ).toMatchObject({ kind: "error" });
    expect(
      decideConfirm({ rows, invite: inv, actorPlayerId: "p5", usage, now: NOW }),
    ).toMatchObject({ kind: "error" });
  });
});

describe("deriveInviteState", () => {
  const base = { live: true, now: NOW, exp: NOW + 60_000 };
  const used = (open: boolean): InviteUsage => ({
    used: { id: "c1", open },
    openId: open ? "c1" : null,
  });

  it("is confirmed while this invite's game is open, finished once it's closed", () => {
    expect(deriveInviteState({ ...base, usage: used(true) })).toBe("confirmed");
    expect(deriveInviteState({ ...base, usage: used(false) })).toBe("finished");
    // Even after expiry or cancel, a used invite reports its game.
    expect(
      deriveInviteState({ ...base, live: false, now: NOW + 120_000, usage: used(false) }),
    ).toBe("finished");
  });

  it("treats an older open challenge between them as confirmed (same rule as confirm)", () => {
    expect(deriveInviteState({ ...base, usage: { used: null, openId: "old" } })).toBe("confirmed");
  });

  it("otherwise cancelled, expired or waiting", () => {
    const none = { used: null, openId: null };
    expect(deriveInviteState({ ...base, live: false, usage: none })).toBe("cancelled");
    expect(deriveInviteState({ ...base, now: NOW + 60_000, usage: none })).toBe("expired");
    expect(deriveInviteState({ ...base, usage: none })).toBe("waiting");
  });
});
