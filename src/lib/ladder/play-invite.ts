import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { PROVISIONAL } from "@/lib/provisional";

/**
 * Stateless, signed QR play invites (OPEN_QUESTIONS #17). Nothing is stored
 * until the partner confirms. Token = base64url(JSON payload) + "." +
 * base64url(HMAC-SHA256(payload)). URL-safe. Pure: no server-only imports.
 */

export type PlayInvite = {
  v: 1;
  /** Inviter's player id. */
  i: string;
  /** Partner's player id. */
  p: string;
  /** Optional table label (1–3 alphanumerics). */
  t?: string;
  /** Random nonce: identifies this invite for cancel/supersede. */
  n: string;
  /** Issued at / expires at, ms since epoch. */
  iat: number;
  exp: number;
};

export type VerifyResult =
  | { ok: true; invite: PlayInvite }
  | { ok: false; reason: "malformed" | "bad_signature" | "expired" };

const TABLE = /^[A-Za-z0-9]{1,3}$/;

/** A valid table label, or null. */
export function parseTable(raw: unknown): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === "string" && TABLE.test(v) ? v : null;
}

const b64url = (buf: Buffer) => buf.toString("base64url");

/** The signing key, derived from a server secret with a fixed purpose label. */
export function deriveInviteSecret(serverSecret: string): Buffer {
  return createHmac("sha256", serverSecret).update("play-invite-v1").digest();
}

function sign(payload: string, secret: Buffer): string {
  return b64url(createHmac("sha256", secret).update(payload).digest());
}

export function signInvite(
  input: { inviterId: string; partnerId: string; table?: string | null },
  secret: Buffer,
  now: number,
  ttlMs: number = PROVISIONAL.playInvite.ttlMs,
): { token: string; invite: PlayInvite } {
  const invite: PlayInvite = {
    v: 1,
    i: input.inviterId,
    p: input.partnerId,
    ...(input.table && TABLE.test(input.table) ? { t: input.table } : {}),
    n: b64url(randomBytes(12)),
    iat: now,
    exp: now + ttlMs,
  };
  const payload = b64url(Buffer.from(JSON.stringify(invite), "utf8"));
  return { token: `${payload}.${sign(payload, secret)}`, invite };
}

function isInvite(x: unknown): x is PlayInvite {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    o.v === 1 &&
    typeof o.i === "string" &&
    typeof o.p === "string" &&
    typeof o.n === "string" &&
    typeof o.iat === "number" &&
    typeof o.exp === "number" &&
    (o.t === undefined || (typeof o.t === "string" && TABLE.test(o.t)))
  );
}

export function verifyInvite(token: unknown, secret: Buffer, now: number): VerifyResult {
  if (typeof token !== "string" || token.length > 1000) return { ok: false, reason: "malformed" };
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: "malformed" };
  const [payload, sig] = parts as [string, string];
  if (!/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]+$/.test(sig)) {
    return { ok: false, reason: "malformed" };
  }

  const expected = Buffer.from(sign(payload, secret));
  const actual = Buffer.from(sig);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return { ok: false, reason: "bad_signature" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (!isInvite(parsed)) return { ok: false, reason: "malformed" };
  if (now >= parsed.exp) return { ok: false, reason: "expired" };
  return { ok: true, invite: parsed };
}

/** "10 minutes" (or "1 minute") from a TTL in ms. */
export function inviteWindowText(ttlMs: number = PROVISIONAL.playInvite.ttlMs): string {
  const mins = Math.round(ttlMs / 60_000);
  return `${mins} ${mins === 1 ? "minute" : "minutes"}`;
}
