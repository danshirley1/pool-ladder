/**
 * Best-effort cancel/supersede for QR play invites (OPEN_QUESTIONS #17).
 *
 * Invites are stateless signed tokens, so "cancel" is a list of revoked
 * nonces, plus the latest nonce per inviter (a new invite supersedes the
 * previous one). In memory: it resets on restart and isn't shared between
 * instances, like the magic-link throttle. If a cancelled invite still gets
 * confirmed, the inviter can withdraw the resulting challenge from
 * /challenges. A DB-backed play_invites table (true cancel, single use,
 * audit) needs a migration. Pure: no server-only imports.
 */

export type InviteRegistry = {
  /** Record a new invite; it supersedes the inviter's previous one. */
  issue(inviterId: string, nonce: string, exp: number, now?: number): void;
  revoke(nonce: string, exp: number): void;
  /** False if revoked or superseded. */
  isLive(inviterId: string, nonce: string, now: number): boolean;
  /** True if this nonce was explicitly revoked (cancel/decline), not just superseded. */
  isRevoked(nonce: string, now: number): boolean;
};

export function createInviteRegistry(): InviteRegistry {
  const revoked = new Map<string, number>(); // nonce -> exp
  const latest = new Map<string, { nonce: string; exp: number }>(); // inviterId -> latest

  const prune = (now: number) => {
    for (const [n, exp] of revoked) if (now >= exp) revoked.delete(n);
    for (const [id, l] of latest) if (now >= l.exp) latest.delete(id);
  };

  return {
    issue(inviterId, nonce, exp, now = Date.now()) {
      prune(now);
      latest.set(inviterId, { nonce, exp });
    },
    revoke(nonce, exp) {
      revoked.set(nonce, exp);
    },
    isLive(inviterId, nonce, now) {
      prune(now);
      if (revoked.has(nonce)) return false;
      const l = latest.get(inviterId);
      return !l || l.nonce === nonce;
    },
    isRevoked(nonce, now) {
      prune(now);
      return revoked.has(nonce);
    },
  };
}

const KEY = Symbol.for("pool-ladder.playInviteRegistry");
type Global = typeof globalThis & { [KEY]?: InviteRegistry };

/** Process-wide registry (survives dev hot reloads). */
export const inviteRegistry: InviteRegistry =
  (globalThis as Global)[KEY] ?? ((globalThis as Global)[KEY] = createInviteRegistry());
