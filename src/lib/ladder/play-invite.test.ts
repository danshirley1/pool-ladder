import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PROVISIONAL } from "@/lib/provisional";
import {
  deriveInviteSecret,
  inviteWindowText,
  parseTable,
  signInvite,
  verifyInvite,
} from "./play-invite";

const SECRET = deriveInviteSecret("server-secret");
const NOW = 1_800_000_000_000;
const ids = {
  inviterId: "11111111-1111-4111-8111-111111111111",
  partnerId: "22222222-2222-4222-8222-222222222222",
};

describe("play invite tokens", () => {
  it("round-trips", () => {
    const { token, invite } = signInvite({ ...ids, table: "3" }, SECRET, NOW);
    const r = verifyInvite(token, SECRET, NOW + 1000);
    expect(r).toEqual({ ok: true, invite });
    expect(invite).toMatchObject({ v: 1, i: ids.inviterId, p: ids.partnerId, t: "3", iat: NOW });
  });

  it("is URL-safe", () => {
    for (let k = 0; k < 20; k++) {
      const { token } = signInvite(ids, SECRET, NOW + k);
      expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
      expect(encodeURIComponent(token)).toBe(token);
    }
  });

  it("uses the provisional TTL by default, and honours an override", () => {
    expect(signInvite(ids, SECRET, NOW).invite.exp - NOW).toBe(PROVISIONAL.playInvite.ttlMs);
    expect(PROVISIONAL.playInvite.ttlMs).toBe(10 * 60_000);
    expect(signInvite(ids, SECRET, NOW, 5_000).invite.exp).toBe(NOW + 5_000);
  });

  it("rejects a tampered payload", () => {
    const { token } = signInvite(ids, SECRET, NOW);
    const [payload, sig] = token.split(".") as [string, string];
    const forged = Buffer.from(
      JSON.stringify({
        ...JSON.parse(Buffer.from(payload, "base64url").toString()),
        p: ids.inviterId,
      }),
    ).toString("base64url");
    expect(verifyInvite(`${forged}.${sig}`, SECRET, NOW)).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });

  it("rejects a tampered signature", () => {
    const { token } = signInvite(ids, SECRET, NOW);
    const last = token.at(-1) === "A" ? "B" : "A";
    expect(verifyInvite(token.slice(0, -1) + last, SECRET, NOW)).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });

  it("rejects the wrong secret", () => {
    const { token } = signInvite(ids, SECRET, NOW);
    expect(verifyInvite(token, deriveInviteSecret("other"), NOW)).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });

  it.each([undefined, null, 42, "", "abc", "a.b.c", ".x", "x.", "a b.c", "x".repeat(2000)])(
    "rejects malformed %j",
    (t) => {
      expect(verifyInvite(t, SECRET, NOW)).toEqual({ ok: false, reason: "malformed" });
    },
  );

  it("rejects a correctly signed but malformed payload", () => {
    const payload = Buffer.from(JSON.stringify({ v: 2 })).toString("base64url");
    const sig = createHmac("sha256", SECRET).update(payload).digest("base64url");
    expect(verifyInvite(`${payload}.${sig}`, SECRET, NOW)).toEqual({
      ok: false,
      reason: "malformed",
    });
  });

  it("is valid until exp and expired at exp", () => {
    const { token, invite } = signInvite(ids, SECRET, NOW);
    expect(verifyInvite(token, SECRET, invite.exp - 1).ok).toBe(true);
    expect(verifyInvite(token, SECRET, invite.exp)).toEqual({ ok: false, reason: "expired" });
  });

  it("drops an invalid table label", () => {
    expect(signInvite({ ...ids, table: "<script>" }, SECRET, NOW).invite.t).toBeUndefined();
  });

  it("uses a fresh nonce each time", () => {
    expect(signInvite(ids, SECRET, NOW).invite.n).not.toBe(signInvite(ids, SECRET, NOW).invite.n);
  });
});

describe("parseTable", () => {
  it.each(["1", "12", "A1", "abc"])("accepts %s", (t) => {
    expect(parseTable(t)).toBe(t);
  });
  it.each(["", "1234", "1 ", "a-b", null, undefined, 3])("rejects %j", (t) => {
    expect(parseTable(t)).toBeNull();
  });
  it("uses the first array value", () => {
    expect(parseTable(["7", "8"])).toBe("7");
  });
});

describe("inviteWindowText", () => {
  it("derives the copy from the TTL", () => {
    expect(inviteWindowText()).toBe("10 minutes");
    expect(inviteWindowText(60_000)).toBe("1 minute");
  });
});
